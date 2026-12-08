/**
 * D2 "What would you like help with? Select one or more areas." The areas depend on the Ask's topic. Career
 * conversations uses the client's list word for word; topics the team adds later fall back to a general list.
 * Optional, stored on the Ask as labels, read by the team. Pure: no database.
 */
const GENERAL = ["Getting started", "Making a decision", "Building skills", "Finding opportunities", "Other"];

export const ASK_AREAS: Record<string, readonly string[]> = {
  "career-conversations": ["Career exploration", "Career transition", "Interview preparation", "Career advancement", "Returning to work", "Resume guidance", "Professional networking", "Choosing a career path", "Other"],
  "college-guidance": ["Choosing a college or program", "Applications and essays", "Financial aid and scholarships", "Graduate school", "Going back to school", "Other"],
  "internship-advice": ["Finding an internship", "Applying", "Making the most of it", "Turning it into a job", "Other"],
  "resume-review": ["Resume structure", "Tailoring it to a role", "Resume for a career change", "LinkedIn profile", "Cover letters", "Other"],
  "interview-preparation": ["Behavioral interviews", "Technical interviews", "Case interviews", "Talking about pay", "Other"],
  entrepreneurship: ["Testing an idea", "Starting a business", "Funding", "Marketing and sales", "Growing a business", "Other"],
  "leadership-development": ["Leading a team", "Becoming a manager", "Communication", "Confidence", "Other"],
  "industry-exposure": ["What a role is really like", "Breaking into an industry", "Skills to build", "Other"],
  "professional-networks": ["Building a network", "Reaching out to people", "Finding a mentor or sponsor", "Events and communities", "Other"],
};

export const areasFor = (topicSlug: string | null | undefined): readonly string[] => ASK_AREAS[topicSlug ?? ""] ?? GENERAL;

/** Only areas that belong to the topic, each once, in list order. */
export const cleanAreas = (topicSlug: string | null | undefined, values: readonly string[]): string[] => areasFor(topicSlug).filter((a) => values.includes(a));
