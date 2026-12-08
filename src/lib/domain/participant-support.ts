/**
 * M12 step 3 and N07: "How can the Village Circle help you today?" Three short groups: mentorship needs, current
 * challenges, and the connections and opportunities someone wants. Pick any, or none. Written for everyone, not only
 * students: young adults, working professionals, founders and people changing careers. Pure: no database.
 */
export const SUPPORT_GROUPS = [
  { key: "mentorship", title: "Mentorship needs", options: ["Career guidance", "Interview preparation", "Resume and LinkedIn", "Education and courses", "Starting a business", "Leadership"] },
  { key: "challenges", title: "Current challenges", options: ["Choosing a direction", "Finding a job", "Changing careers", "Getting promoted", "Building confidence", "Balancing work, study and life"] },
  { key: "connections", title: "Connections and opportunities", options: ["People in my field", "Jobs and internships", "Scholarships and funding", "Events and workshops"] },
] as const;

export const SUPPORT_OPTIONS: readonly string[] = SUPPORT_GROUPS.flatMap((g) => g.options);

/** Only known options, each once, in the order they are listed. */
export const cleanSupport = (values: readonly string[]): string[] => SUPPORT_OPTIONS.filter((o) => values.includes(o));
