"""Pydantic 数据模型 — 严格区分『面试真题（强制留白待讨论）』与『面试知识点（直接结构化提炼）』"""

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


class ExtractedQuestionItem(BaseModel):
    """
    供 Agent 多模态读取图文/视频后入库的数据结构：
    - 当 item_type == 'question'（面试真题）时：严禁填写任何答案（knowledge_content 必须为 None，my_answer 物理不存在），留待用户与 Agent 共同讨论！
    - 当 item_type == 'knowledge'（面试知识点）时：无需讨论，Agent 必须通过多模态（图文或视频画面+语音）将原帖知识完整结构化提炼至 knowledge_content，供用户直接阅读！
    """

    model_config = ConfigDict(extra="forbid")

    overwrite_question_id: int | None = Field(
        default=None,
        description="可选：当针对已有条目（如重新深度分析某个知识点 #ID）进行重提覆盖时，指定目标题目 ID 原地更新，避免改标题产生重复卡片",
    )
    source_aweme_id: str = Field(..., description="来源抖音作品 aweme_id")
    source_image_indices: list[int] = Field(
        default_factory=list,
        description="该条目在图文作品中对应的图片序号（从 1 开始，如 [1, 2]；视频或纯正文可为空）",
    )
    item_type: Literal["question", "knowledge"] = Field(
        default="question",
        description=(
            "条目类型：question=候选人真实面试经历复盘中的面试真题（留白待共创讨论）；"
            "knowledge=技术解析/干货科普/带『面试官问...』反问式标题钩子的单点知识解答视频或图文（直接结构化整理干货全文）"
        ),
    )
    question_text: str = Field(..., min_length=2, description="面试真题题干，或知识点卡片标题")
    company: str = Field(
        default="未注明",
        description="面试公司（如 字节跳动、美团、腾讯；知识点可填 通用高频）",
    )
    department_or_role: str | None = Field(
        default=None,
        description="原帖提及的部门/事业群或岗位（未提及则为 None）",
    )
    interview_round: str | None = Field(
        default=None,
        description="原帖提及的面试轮次（如 一面、二面；知识点为 None）",
    )
    question_date: str | None = Field(
        default=None,
        description="面试时间或原帖发布日期（YYYY-MM-DD）",
    )
    category: str = Field(
        default="综合",
        description="一级技术分类（如 大模型与Agent、后端与架构、Java、Go、Python、MySQL与数据库、Redis与缓存、计算机网络、操作系统、算法与手撕、前端与交互、项目拷打、HR与综合）",
    )
    knowledge_tags: list[str] = Field(
        default_factory=list,
        description="细粒度考点/知识点标签列表",
    )
    author_reference: str | None = Field(
        default=None,
        description="针对 question（面试真题）：仅当原帖作者本人已写出参考回答时忠实摘录（无则 None）；针对 knowledge 可留空或放原帖一句话简介",
    )
    knowledge_content: str | None = Field(
        default=None,
        description="【仅限 item_type='knowledge' 填写！】通过多模态读取图文或视频（画面抽帧+语音转录）后，为用户完整结构化整理好的 Markdown 知识正文。若 item_type='question' 则严禁填写此字段！",
    )

    @model_validator(mode="after")
    def check_strict_question_vs_knowledge_boundary(self) -> "ExtractedQuestionItem":
        if self.item_type == "question" and self.knowledge_content:
            raise ValueError(
                "违反红线：item_type='question'（面试真题）提取阶段严禁填写 knowledge_content 或答案，必须留白与用户讨论！"
            )
        return self


class ExtractCommitBatch(BaseModel):
    """批量提交提取结果"""

    model_config = ConfigDict(extra="forbid")

    replace_sources: list[str] = Field(
        default_factory=list,
        description="可选：重提整条源作品前，先清空这些 aweme_id 下未共创的旧条目再重新写入（保护已有 my_answer 的真题）",
    )
    mark_sources_extracted: list[str] = Field(
        default_factory=list,
        description="提取完成后需标记为 extracted 状态的 aweme_id 列表",
    )
    mark_sources_skipped: list[str] = Field(
        default_factory=list,
        description="完全无关的日常/娱乐内容、需标记为 skipped 状态的 aweme_id 列表",
    )
    items: list[ExtractedQuestionItem] = Field(
        default_factory=list,
        description="提取出的面试真题与结构化知识点列表",
    )


class QuestionUpdateInput(BaseModel):
    """更新题目或知识点基础信息（支持真题 <-> 知识点安全互转）"""

    question_text: str | None = None
    item_type: Literal["question", "knowledge"] | None = None
    company: str | None = None
    department_or_role: str | None = None
    interview_round: str | None = None
    question_date: str | None = None
    category: str | None = None
    knowledge_tags: list[str] | None = None
    source_image_indices: list[int] | None = None
    author_reference: str | None = None
    status: Literal["todo", "discussing", "done", "review"] | None = None
    is_starred: bool | None = None
    clear_answer: bool | None = None
    demote_answer_to_reference: bool | None = None


class AnswerSaveInput(BaseModel):
    """用于保存面试真题的共创答案，或更新知识点的结构化正文"""

    my_answer: str = Field(..., description="Markdown 正文（真题为共创答案，知识点为结构化知识内容）")
    discussion_notes: str | None = Field(
        default=None,
        description="补充笔记或追问扩展",
    )
    status: Literal["todo", "discussing", "done", "review"] = Field(
        default="done",
        description="更新后的状态",
    )
