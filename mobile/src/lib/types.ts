// Gleiches Format wie src/lib/app-chat.ts im Server.
export type TextBlock = { type: 'text'; text: string };
export type ToolUseBlock = { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> };
export type ToolResultBlock = { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };
export type Block = TextBlock | ToolUseBlock | ToolResultBlock;
export interface ChatMessage { role: 'user' | 'assistant'; content: Block[] }

export interface Buch { id: string; titel: string; autor: string; genre: string | null; status: string; siegel: string | null; diktat_quote: number | null; updated_at: string }
export interface KontoInfo { email: string | null; connector: { url: string; verbunden: string[] } }
export interface RegalBuch { book_id: string; title: string; author: string; genre: string | null; age_rating: number | null; votes: number; avg_stars: number | null }
