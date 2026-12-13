/** Option lists shared by the sign-up and profile boards. */
export const NG_STATES = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT Abuja", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];
export const US_STATES = ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "District of Columbia", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming"];
export const UK_REGIONS = ["East Midlands", "East of England", "London", "North East England", "North West England", "South East England", "South West England", "West Midlands", "Yorkshire and the Humber", "Scotland", "Wales", "Northern Ireland"];
/** Sign-up countries for now: the three with a state list, plus everyone else. */
export const SIGNUP_COUNTRIES = ["United States", "Nigeria", "United Kingdom", "Others"];
/** The state or region list for a country, or null when the person types their own. */
export const regionsFor = (country?: string | null) => (country === "Nigeria" ? NG_STATES : country === "United Kingdom" ? UK_REGIONS : country === "United States" ? US_STATES : null);
export const COUNTRIES = ["United States", "Canada", "Nigeria", "Ghana", "Kenya", "South Africa", "United Kingdom", "Other"];
export const HEARD_FROM = ["A teacher or school", "At school or church", "A friend or family member", "A mentor", "Social media", "An event", "Other"];
export const RELATIONSHIPS = ["Parent", "Guardian", "Grandparent", "Aunt or uncle", "Older sibling", "Other relative"];
export const STAGES: [string, string][] = [["HIGH_SCHOOL", "In high school"], ["COLLEGE", "In college or university"], ["GRADUATE", "Finished studying, looking for work"], ["EARLY_CAREER", "Working"], ["OTHER", "Something else"]];
export const GOALS = ["Figure out my direction", "Get my first job", "Find an internship", "Change careers", "Grow in my current role", "Start or grow a business", "Go back to school or study further", "Something else"];
export const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }));

/* Mentor sign-up (DK7 / DK8, M5 / M6) */
export const MENTOR_AREAS = ["Careers", "School and exams", "Money", "Starting something", "Wellbeing", "Life after school", "Tech", "Health", "Law", "Arts"];
export const SENIORITY = ["Early career", "Mid-career", "Senior professional", "Leader or executive", "Business owner", "Retired"];
export const EXPERIENCE_YEARS = ["Under 3 years", "3 to 5 years", "5 to 10 years", "10 to 15 years", "Over 15 years"];
export const TIME_ZONES = ["Eastern Time (US), UTC-5", "Central Time (US), UTC-6", "Mountain Time (US), UTC-7", "Pacific Time (US), UTC-8", "Alaska Time (US), UTC-9", "Hawaii Time (US), UTC-10", "West Africa Time (WAT), UTC+1", "Greenwich Mean Time (GMT), UTC+0", "UK time (GMT/BST)", "Central European Time, UTC+1", "Central Africa Time (CAT), UTC+2", "East Africa Time (EAT), UTC+3", "Other"];
export const MENTOR_HEARD = ["A friend or colleague", "My employer", "A professional body", "Social media", "An event", "A young person I know", "Other"];
export const MONTHLY_HOURS = [["1", "1 hour (One Hour Challenge)"], ["2", "2 hours"], ["3", "3 hours"], ["4", "4 hours"], ["6", "6 hours"], ["8", "8 hours"]] as const;
