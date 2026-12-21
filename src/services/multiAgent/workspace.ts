import crypto from 'node:crypto';
import type {
  AgentEvidenceItem,
  MultiAgentId,
  SharedWorkspaceEntry,
} from '../../types/multiAgent.ts';
import { sanitizeUntrustedText } from './protocol.ts';

/**
 * Task-scoped shared workspace for controlled agent collaboration.
 * Agents ONLY read approved entries explicitly visible to them (dependency isolation)
 * — never another agent's full raw conversation history.
 */
export class SharedAgentWorkspace {
  private readonly runId: string;
  private readonly entries: SharedWorkspaceEntry[] = [];
  private readonly byTaskId = new Map<string, SharedWorkspaceEntry>();

  constructor(runId: string) {
    this.runId = runId;
  }

  publish(params: {
    taskId: string;
    authorAgentId: MultiAgentId;
    title: string;
    summary: string;
    evidence?: AgentEvidenceItem[];
    confidence: number;
    approved?: boolean;
    visibleToAgents?: MultiAgentId[];
  }): SharedWorkspaceEntry {
    const entry: SharedWorkspaceEntry = {
      id: crypto.randomUUID(),
      runId: this.runId,
      taskId: params.taskId,
      authorAgentId: params.authorAgentId,
      title: sanitizeUntrustedText(params.title, 180),
      summary: sanitizeUntrustedText(params.summary, 6_000),
      evidence: (params.evidence || []).slice(0, 12),
      confidence: Number(Math.max(0, Math.min(1, params.confidence)).toFixed(3)),
      approved: params.approved !== false,
      visibleToAgents:
        params.visibleToAgents && params.visibleToAgents.length > 0
          ? params.visibleToAgents
          : ['master', 'planner', 'research', 'developer', 'analyst', 'writer', 'qa', 'security'],
      createdAt: new Date().toISOString(),
    };

    const existingIdx = this.entries.findIndex((e) => e.taskId === params.taskId);
    if (existingIdx !== -1) {
      this.entries[existingIdx] = entry;
    } else {
      this.entries.push(entry);
    }
    this.byTaskId.set(params.taskId, entry);
    return entry;
  }

  hydrate(entries: SharedWorkspaceEntry[]): void {
    this.entries.length = 0;
    this.byTaskId.clear();
    for (const entry of entries) {
      this.entries.push(entry);
      this.byTaskId.set(entry.taskId, entry);
    }
  }

  /**
   * Returns strictly approved workspace entries belonging to the requested
   * dependency task IDs and visible to the requesting agent role.
   */
  readForAgent(params: {
    agentId: MultiAgentId;
    dependencyTaskIds: string[];
    includeAllApproved?: boolean;
  }): SharedWorkspaceEntry[] {
    const depSet = new Set(params.dependencyTaskIds);
    return this.entries.filter((entry) => {
      if (!entry.approved) return false;
      if (!entry.visibleToAgents.includes(params.agentId)) return false;
      if (params.includeAllApproved) return true;
      return depSet.has(entry.taskId);
    });
  }

  formatContextBlock(entries: SharedWorkspaceEntry[]): string {
    if (entries.length === 0) return 'No upstream workspace artifacts assigned to this task.';
    return entries
      .map((entry, idx) => {
        const evidenceLines =
          entry.evidence.length > 0
            ? `\nEvidence:\n${entry.evidence
                .slice(0, 5)
                .map((e) => `- [${e.source}] ${e.title ? `${e.title}: ` : ''}${e.snippet}${e.url ? ` (${e.url})` : ''}`)
                .join('\n')}`
            : '';
        return `### Artifact ${idx + 1}: ${entry.title} (from ${entry.authorAgentId}, task ${entry.taskId}, confidence ${entry.confidence})\n${entry.summary}${evidenceLines}`;
      })
      .join('\n\n');
  }

  getAll(): SharedWorkspaceEntry[] {
    return [...this.entries];
  }

  getByTaskId(taskId: string): SharedWorkspaceEntry | undefined {
    return this.byTaskId.get(taskId);
  }
}
