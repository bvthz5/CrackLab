"""Central ORM model registry importing all 33 CrackLab database tables."""

from app.models.certifications import Certification, ExamDomain, ExamSubtopic, ExamTopic
from app.models.exam import (
    AnswerAttempt,
    ExamAttempt,
    ExamResult,
    ExamSession,
    ExamSessionQuestion,
    ExamTemplate,
)
from app.models.mcq import (
    Question,
    QuestionGenerationBatch,
    QuestionOption,
    QuestionSource,
    QuestionTag,
)
from app.models.performance import (
    IncorrectQuestionRecord,
    QuestionExposureHistory,
    RevisionExamSession,
    TopicPerformance,
)
from app.models.resources import (
    Note,
    NoteBookmark,
    NoteRevisionRecord,
    NoteSection,
    NoteSource,
    Resource,
    ResourceChunk,
    ResourceFile,
    ResourceProcessingJob,
    ResourceSource,
)
from app.models.written import (
    WrittenAnswerRubric,
    WrittenEvaluation,
    WrittenQuestion,
    WrittenSubmission,
)

__all__ = [
    "AnswerAttempt",
    "Certification",
    "ExamAttempt",
    "ExamDomain",
    "ExamResult",
    "ExamSession",
    "ExamSessionQuestion",
    "ExamSubtopic",
    "ExamTemplate",
    "ExamTopic",
    "IncorrectQuestionRecord",
    "Note",
    "NoteBookmark",
    "NoteRevisionRecord",
    "NoteSection",
    "NoteSource",
    "Question",
    "QuestionExposureHistory",
    "QuestionGenerationBatch",
    "QuestionOption",
    "QuestionSource",
    "QuestionTag",
    "Resource",
    "ResourceChunk",
    "ResourceFile",
    "ResourceProcessingJob",
    "ResourceSource",
    "RevisionExamSession",
    "TopicPerformance",
    "WrittenAnswerRubric",
    "WrittenEvaluation",
    "WrittenQuestion",
    "WrittenSubmission",
]
