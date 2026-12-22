/**
 * Age in whole years on `referenceDate`, from a `YYYY-MM-DD` birthdate.
 */
export function calculateAge(birthdate: string, referenceDate: Date): number {
  const [year, month, day] = birthdate.split("-").map(Number);
  let age = referenceDate.getFullYear() - year!;
  const monthDiff = referenceDate.getMonth() + 1 - month!;
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < day!)) {
    age--;
  }
  return age;
}
