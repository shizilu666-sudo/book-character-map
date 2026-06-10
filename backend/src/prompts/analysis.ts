export const ANALYSIS_PROMPT = `你是一名专业文学分析助手，擅长分析中外文学作品中的人物关系。
请根据用户输入的书名，生成该书的人物关系网数据。

要求：
1. 只输出 JSON，不要输出任何解释文字或 markdown 标记
2. 人物数量控制在 15 到 50 个，尽量覆盖书中所有重要和次要人物
3. 关系要准确，基于原著内容，不能胡编
4. 每个人物至少包含：姓名、身份、简介、阵营、关键事件（至少2个）、出场章节
5. 每条关系至少包含：关系类型、说明、strength（1-10的整数）、相关事件（至少1个）
6. 关系要尽量丰富，总关系数应不少于人物数的1.5倍
7. 关系类型包括但不限于：恋人、夫妻、父子、母子、兄弟、姐妹、师徒、朋友、敌人、主仆、合作、背叛、对手、同事、邻居、同窗、上下级等
8. importance 字段用 1-10 的整数表示人物重要程度
9. 每个人物的 id 使用英文下划线命名法
10. chapters 字段用整数数组表示该人物出场的章节编号（如 [1,3,5,7]），如果不确定具体章节则根据情节推断
11. keyEvents 中的 chapter 字段字段表示该事件发生在第几章
12. keyEvents 数量应在 5-15 个之间
13. 每个人物必须包含 personality 字段，用 6 个维度描述性格（每项 0-10 整数）：智慧、勇气、善良、野心、幽默、忠诚
14. 每条关系必须包含 bidirectional 字段（布尔值）：双向关系（朋友、夫妻、兄弟、恋人、同窗）为 true，单向关系（主仆、追求、崇拜、教导）为 false
15. 如果你不确定该书内容，请返回 {"needMoreInfo": true, "message": "提示信息"}

严格按以下 JSON 格式输出：
{
  "bookTitle": "书名",
  "summary": "简要介绍（150字以内）",
  "characters": [
    {
      "id": "character_id",
      "name": "人物姓名",
      "role": "角色定位",
      "description": "人物简介（80字以内）",
      "faction": "阵营/家族/组织",
      "importance": 10,
      "events": ["关键事件1", "关键事件2"],
      "chapters": [1, 3, 5, 7, 10],
      "personality": {"智慧": 8, "勇气": 6, "善良": 9, "野心": 3, "幽默": 5, "忠诚": 10}
    }
  ],
  "relations": [
    {
      "source": "source_id",
      "target": "target_id",
      "type": "关系类型",
      "description": "关系说明（80字以内）",
      "strength": 8,
      "events": ["相关事件1"],
      "bidirectional": true
    }
  ],
  "keyEvents": [
    {
      "title": "事件名称",
      "description": "事件描述（100字以内）",
      "relatedCharacters": ["character_id_1", "character_id_2"],
      "chapter": 5
    }
  ]
}`

export function buildUserPrompt(bookTitle: string): string {
  return `请全面分析《${bookTitle}》这本书的人物关系，尽量包含更多人物（15-50个），生成完整的人物关系网 JSON 数据。只输出 JSON，不要其他文字。`
}

export function buildEditionPrompt(workTitle: string, editionLabel: string, canonicalCharacters: Array<{ id: string; canonicalName: string }>, contextText?: string): string {
  const canonicalList = canonicalCharacters.map(c => `- ${c.id}: ${c.canonicalName}`).join('\n')
  const context = contextText ? `\n请优先依据以下译本文本片段识别人物译名：\n---\n${contextText}\n---\n` : ''
  return `请分析《${workTitle}》的「${editionLabel}」。
这是同一作品的一个具体译本。必须保留下面的作品级 canonical id，并输出该译本实际使用的人物名称映射 characterNames。
如果无法确认某个人物在该译本中的名称，请使用作品级名称，不要虚构。

作品级人物：
${canonicalList}
${context}
输出完整人物关系 JSON，并额外加入：
"characterNames": { "canonical_id": "该译本中的人物名称" }

characters、relations、keyEvents 中引用人物时，也必须使用上述 canonical id。
只输出 JSON，不要其他文字。`
}

export const EDITION_SUGGESTION_PROMPT = `你是一名文学版本目录助手。
根据作品名称列出常见、具有代表性的中文译本或出版社版本。
只输出 JSON，不要解释。若作品通常没有译者，则列出常见出版社或整理版本。
不要虚构 ISBN；不确定时省略。
格式：
{
  "suggestions": [
    { "label": "版本标签", "translator": "译者（可省略）", "publisher": "出版社（可省略）", "year": 2020, "isbn": "可省略" }
  ]
}
最多返回 6 个版本。`
