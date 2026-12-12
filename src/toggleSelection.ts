export function toggleSelection<T extends string>(
  values: readonly T[],
  value: T,
) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}
