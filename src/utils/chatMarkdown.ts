import type { ChatMessage } from '../types/faiza.ts';

export function formatConversationMarkdown(
  messages: ChatMessage[],
  title = 'FAIZA Conversation'
): string {
  const safeTitle = title.trim() || 'FAIZA Conversation';
  return [
    `# ${safeTitle}`,
    `Exported: ${new Date().toLocaleString()}`,
    '',
    ...messages.map(
      (m) =>
        `### ${m.role === 'user' ? 'You' : 'FAIZA'} (${new Date(m.createdAt).toLocaleString()})\n${m.content}\n`
    ),
  ].join('\n');
}

export function filterMessagesByQuery(messages: ChatMessage[], query: string): ChatMessage[] {
  const q = query.trim().toLowerCase();
  if (!q) return messages;
  return messages.filter((m) => m.content.toLowerCase().includes(q));
}
