import OpenAI from 'openai'
import { ANALYSIS_PROMPT, EDITION_SUGGESTION_PROMPT, buildEditionPrompt, buildUserPrompt } from '../prompts/analysis'

interface AIConfig {
  provider: string
  apiKey: string
  baseUrl: string
  model: string
}

function getConfig(): AIConfig {
  return {
    provider: process.env.AI_PROVIDER || 'openai',
    apiKey: process.env.AI_API_KEY || '',
    baseUrl: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.AI_MODEL || 'gpt-4o-mini',
  }
}

function getClient(): OpenAI {
  const config = getConfig()
  if (!config.apiKey) {
    throw new Error('AI_API_KEY is not configured. Please set it in backend/.env file.')
  }
  return new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl,
  })
}

export async function analyzeBook(bookTitle: string, forceRefresh?: boolean, contextText?: string): Promise<any> {
  const config = getConfig()
  const client = getClient()

  const userMsg = contextText
    ? `请基于以下文本分析《${bookTitle}》的人物关系，生成 JSON 数据。只输出 JSON。\n\n---\n${contextText}\n---`
    : buildUserPrompt(bookTitle)

  const response = await client.chat.completions.create({
    model: config.model,
    messages: [
      { role: 'system', content: ANALYSIS_PROMPT },
      { role: 'user', content: userMsg },
    ],
    temperature: 0.7,
    max_tokens: 16000,
    response_format: { type: 'json_object' },
  })

  const content = response.choices[0]?.message?.content
  if (!content) {
    throw new Error('AI returned empty response')
  }

  try {
    const data = JSON.parse(content)
    return data
  } catch (e) {
    // Try to extract JSON from the response if it contains extra text
    const jsonMatch = content.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0])
    }
    throw new Error('AI returned invalid JSON')
  }
}

export async function analyzeEdition(
  workTitle: string,
  editionLabel: string,
  canonicalCharacters: Array<{ id: string; canonicalName: string }>,
  contextText?: string,
): Promise<any> {
  const config = getConfig()
  const client = getClient()
  const response = await client.chat.completions.create({
    model: config.model,
    messages: [
      { role: 'system', content: ANALYSIS_PROMPT },
      { role: 'user', content: buildEditionPrompt(workTitle, editionLabel, canonicalCharacters, contextText) },
    ],
    temperature: 0.3,
    max_tokens: 16000,
    response_format: { type: 'json_object' },
  })
  const content = response.choices[0]?.message?.content
  if (!content) throw new Error('AI returned empty response')
  return JSON.parse(content)
}

export async function suggestEditions(bookTitle: string): Promise<any[]> {
  const config = getConfig()
  const client = getClient()
  const response = await client.chat.completions.create({
    model: config.model,
    messages: [
      { role: 'system', content: EDITION_SUGGESTION_PROMPT },
      { role: 'user', content: `请列出《${bookTitle}》常见版本。` },
    ],
    temperature: 0.2,
    max_tokens: 2000,
    response_format: { type: 'json_object' },
  })
  const content = response.choices[0]?.message?.content
  if (!content) throw new Error('AI returned empty response')
  const data = JSON.parse(content)
  return Array.isArray(data.suggestions) ? data.suggestions.slice(0, 6) : []
}
