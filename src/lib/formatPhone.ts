export function formatPhone(value: string): string {
  const compact = value.replace(/[\s()-]/g, "");

  const international = compact.match(
    /^(?:\+233|00233|233)(\d{2})(\d{3})(\d{4})$/
  );

  if (international) {
    return `+233 ${international[1]} ${international[2]} ${international[3]}`;
  }

  const local = compact.match(
    /^(0\d{2})(\d{3})(\d{4})$/
  );

  if (local) {
    return `${local[1]} ${local[2]} ${local[3]}`;
  }

  return value;
}