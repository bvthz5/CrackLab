"""phase3_notes_engine_tables_and_provenance

Revision ID: 0002_phase3_notes_engine
Revises: 0001_initial_cracklab_schema
Create Date: 2026-12-08 10:25:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_phase3_notes_engine"
down_revision: str | Sequence[str] | None = "0001_initial_cracklab_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == "sqlite"

    # 1. Certification & Domain verification tracking (Requirement 7)
    with op.batch_alter_table("certifications") as batch_op:
        batch_op.add_column(
            sa.Column("objectives_last_verified_at", sa.DateTime(timezone=True), nullable=True)
        )

    with op.batch_alter_table("exam_domains") as batch_op:
        batch_op.add_column(
            sa.Column("source_url", sa.Text(), server_default=sa.text("''"), nullable=False)
        )
        batch_op.add_column(
            sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=True)
        )

    # 2. Resource metadata & DOCX type support (preserve existing rows)
    if is_sqlite:
        with op.batch_alter_table("resources", recreate="always") as batch_op:
            batch_op.add_column(
                sa.Column("description", sa.Text(), server_default=sa.text("''"), nullable=False)
            )
            batch_op.add_column(
                sa.Column(
                    "source_version",
                    sa.String(length=64),
                    server_default=sa.text("'1.0'"),
                    nullable=False,
                )
            )
            batch_op.add_column(sa.Column("error_message", sa.Text(), nullable=True))
            batch_op.drop_constraint(
                op.f("ck_resources_resource_type_valid"), type_="check"
            )
            batch_op.create_check_constraint(
                op.f("ck_resources_resource_type_valid"),
                "resource_type IN ('pdf', 'docx', 'text', 'markdown', 'url', 'exam_template', 'microsoft_learn')",
            )
    else:
        op.add_column(
            "resources",
            sa.Column("description", sa.Text(), server_default=sa.text("''"), nullable=False),
        )
        op.add_column(
            "resources",
            sa.Column(
                "source_version",
                sa.String(length=64),
                server_default=sa.text("'1.0'"),
                nullable=False,
            ),
        )
        op.add_column("resources", sa.Column("error_message", sa.Text(), nullable=True))
        op.drop_constraint(
            op.f("ck_resources_resource_type_valid"), "resources", type_="check"
        )
        op.create_check_constraint(
            op.f("ck_resources_resource_type_valid"),
            "resources",
            "resource_type IN ('pdf', 'docx', 'text', 'markdown', 'url', 'exam_template', 'microsoft_learn')",
        )

    # 3. File checksum tracking for duplicate file detection
    with op.batch_alter_table("resource_files") as batch_op:
        batch_op.add_column(
            sa.Column(
                "file_checksum",
                sa.String(length=64),
                server_default=sa.text("''"),
                nullable=False,
            )
        )
    op.create_index("ix_resource_files_checksum", "resource_files", ["file_checksum"], unique=False)

    # 4. Chunk page_number & section_heading provenance
    with op.batch_alter_table("resource_chunks") as batch_op:
        batch_op.add_column(sa.Column("page_number", sa.Integer(), nullable=True))
        batch_op.add_column(
            sa.Column(
                "section_heading",
                sa.String(length=260),
                server_default=sa.text("''"),
                nullable=False,
            )
        )

    # 5. Note section grounding classification & citations
    with op.batch_alter_table("note_sections") as batch_op:
        batch_op.add_column(
            sa.Column(
                "grounding_type",
                sa.String(length=32),
                server_default=sa.text("'directly_supported'"),
                nullable=False,
            )
        )
        batch_op.add_column(
            sa.Column(
                "missing_info_notes", sa.Text(), server_default=sa.text("''"), nullable=False
            )
        )
        batch_op.add_column(
            sa.Column(
                "source_references", sa.JSON(), server_default=sa.text("'[]'"), nullable=False
            )
        )
        batch_op.create_check_constraint(
            op.f("ck_note_sections_note_section_grounding_valid"),
            "grounding_type IN ('directly_supported', 'additional_explanation', 'inference', 'needs_verification')",
        )

    # 6. New table: note_sources
    op.create_table(
        "note_sources",
        sa.Column("note_id", sa.Uuid(), nullable=False),
        sa.Column("note_section_id", sa.Uuid(), nullable=True),
        sa.Column("resource_id", sa.Uuid(), nullable=True),
        sa.Column("chunk_id", sa.Uuid(), nullable=True),
        sa.Column("source_title", sa.String(length=260), nullable=False),
        sa.Column("source_locator", sa.Text(), nullable=False),
        sa.Column("page_number", sa.Integer(), nullable=True),
        sa.Column("section_heading", sa.String(length=260), nullable=False),
        sa.Column("excerpt", sa.Text(), nullable=False),
        sa.Column("support_type", sa.String(length=32), nullable=False),
        sa.Column("external_url", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "support_type IN ('directly_supported', 'additional_explanation', 'inference', 'needs_verification', 'external_official_doc')",
            name=op.f("ck_note_sources_note_source_support_type_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["chunk_id"],
            ["resource_chunks.id"],
            name=op.f("fk_note_sources_chunk_id_resource_chunks"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["note_id"],
            ["notes.id"],
            name=op.f("fk_note_sources_note_id_notes"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["note_section_id"],
            ["note_sections.id"],
            name=op.f("fk_note_sources_note_section_id_note_sections"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["resource_id"],
            ["resources.id"],
            name=op.f("fk_note_sources_resource_id_resources"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_note_sources")),
    )
    op.create_index("ix_note_sources_note_id", "note_sources", ["note_id"], unique=False)
    op.create_index("ix_note_sources_resource_id", "note_sources", ["resource_id"], unique=False)

    # 7. New table: note_bookmarks
    op.create_table(
        "note_bookmarks",
        sa.Column("note_id", sa.Uuid(), nullable=False),
        sa.Column("bookmark_note", sa.Text(), nullable=False),
        sa.Column(
            "bookmarked_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["note_id"],
            ["notes.id"],
            name=op.f("fk_note_bookmarks_note_id_notes"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_note_bookmarks")),
        sa.UniqueConstraint("note_id", name="uq_note_bookmarks_note_id"),
    )
    op.create_index(op.f("ix_note_bookmarks_note_id"), "note_bookmarks", ["note_id"], unique=False)

    # 8. New table: note_revision_status
    op.create_table(
        "note_revision_status",
        sa.Column("note_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("revision_count", sa.Integer(), nullable=False),
        sa.Column("last_reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes_memo", sa.Text(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('not_started', 'needs_revision', 'understood')",
            name=op.f("ck_note_revision_status_note_revision_record_status_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["note_id"],
            ["notes.id"],
            name=op.f("fk_note_revision_status_note_id_notes"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_note_revision_status")),
        sa.UniqueConstraint("note_id", name="uq_note_revision_status_note_id"),
    )
    op.create_index(
        op.f("ix_note_revision_status_note_id"),
        "note_revision_status",
        ["note_id"],
        unique=False,
    )


def downgrade() -> None:
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == "sqlite"

    op.drop_index(op.f("ix_note_revision_status_note_id"), table_name="note_revision_status")
    op.drop_table("note_revision_status")

    op.drop_index(op.f("ix_note_bookmarks_note_id"), table_name="note_bookmarks")
    op.drop_table("note_bookmarks")

    op.drop_index("ix_note_sources_resource_id", table_name="note_sources")
    op.drop_index("ix_note_sources_note_id", table_name="note_sources")
    op.drop_table("note_sources")

    with op.batch_alter_table("note_sections") as batch_op:
        batch_op.drop_constraint(
            op.f("ck_note_sections_note_section_grounding_valid"), type_="check"
        )
        batch_op.drop_column("source_references")
        batch_op.drop_column("missing_info_notes")
        batch_op.drop_column("grounding_type")

    with op.batch_alter_table("resource_chunks") as batch_op:
        batch_op.drop_column("section_heading")
        batch_op.drop_column("page_number")

    op.drop_index("ix_resource_files_checksum", table_name="resource_files")
    with op.batch_alter_table("resource_files") as batch_op:
        batch_op.drop_column("file_checksum")

    if is_sqlite:
        with op.batch_alter_table("resources", recreate="always") as batch_op:
            batch_op.drop_constraint(
                op.f("ck_resources_resource_type_valid"), type_="check"
            )
            batch_op.create_check_constraint(
                op.f("ck_resources_resource_type_valid"),
                "resource_type IN ('pdf', 'text', 'markdown', 'url', 'exam_template', 'microsoft_learn')",
            )
            batch_op.drop_column("error_message")
            batch_op.drop_column("source_version")
            batch_op.drop_column("description")
    else:
        op.drop_constraint(
            op.f("ck_resources_resource_type_valid"), "resources", type_="check"
        )
        op.create_check_constraint(
            op.f("ck_resources_resource_type_valid"),
            "resources",
            "resource_type IN ('pdf', 'text', 'markdown', 'url', 'exam_template', 'microsoft_learn')",
        )
        op.drop_column("resources", "error_message")
        op.drop_column("resources", "source_version")
        op.drop_column("resources", "description")

    with op.batch_alter_table("exam_domains") as batch_op:
        batch_op.drop_column("last_verified_at")
        batch_op.drop_column("source_url")

    with op.batch_alter_table("certifications") as batch_op:
        batch_op.drop_column("objectives_last_verified_at")
