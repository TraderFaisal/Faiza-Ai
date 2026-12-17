export interface PromptTemplateItem {
  id: string;
  label: string;
  hint: string;
  apply: (currentDraft: string) => string;
}

export const CHAT_PROMPT_TEMPLATES: PromptTemplateItem[] = [
  {
    id: 'polish',
    label: 'Polish & Executive',
    hint: 'Rewrite clearly & professionally',
    apply: (draft) => {
      const clean = draft.trim();
      return clean
        ? `Rewrite and polish this so it sounds crisp, executive, and natural:\n\n${clean}`
        : 'Help me draft a polished, concise message about: ';
    },
  },
  {
    id: 'bangla',
    label: 'Bangla / Banglish',
    hint: 'Natural Bangla explanation',
    apply: (draft) => {
      const clean = draft.trim();
      return clean
        ? `Explain this clearly in natural Bangla (with key English terms where helpful):\n\n${clean}`
        : 'সহজ বাংলায় বুঝিয়ে বলো: ';
    },
  },
  {
    id: 'debug',
    label: 'Debug & Optimize Code',
    hint: 'Find bugs & clean up code',
    apply: (draft) => {
      const clean = draft.trim();
      return clean
        ? `Inspect this code, explain any root-cause bugs, and provide the clean fixed version:\n\n\`\`\`\n${clean}\n\`\`\``
        : 'Debug and optimize this code for me:\n\n';
    },
  },
  {
    id: 'deep-plan',
    label: 'Step-by-Step Plan',
    hint: 'Actionable structured roadmap',
    apply: (draft) => {
      const clean = draft.trim();
      return clean
        ? `Break this down into a practical, prioritized step-by-step action plan:\n\n${clean}`
        : 'Create a step-by-step action plan for: ';
    },
  },
  {
    id: 'summarize',
    label: 'TL;DR Summary',
    hint: 'Extract key takeaways',
    apply: (draft) => {
      const clean = draft.trim();
      return clean
        ? `Summarize the key takeaways and action items concisely from this:\n\n${clean}`
        : 'Give me a concise bullet-point summary of: ';
    },
  },
];
