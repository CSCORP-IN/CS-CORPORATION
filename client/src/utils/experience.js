/**
 * Dynamically calculates Ankit Chaudhary's completed years of experience from March 2022.
 * Always floors to completed whole years:
 *   - 4 years 8 months -> "4+"
 *   - 5 years 1 month  -> "5+"
 */
export const getAnkitExperienceYears = (referenceDate = new Date()) => {
    const startYear = 2022;
    const startMonth = 2; // March (0-indexed: Jan = 0, Feb = 1, Mar = 2)
    const totalMonths =
        (referenceDate.getFullYear() - startYear) * 12 +
        (referenceDate.getMonth() - startMonth);
    return Math.max(0, Math.floor(totalMonths / 12));
};

export const getAnkitExperienceLabel = (referenceDate = new Date()) =>
    `${getAnkitExperienceYears(referenceDate)}+`;
