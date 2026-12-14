export function normalizeApplicantName(name: string): string {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
}

export async function hashApplicantName(name: string): Promise<string> {
  const normalizedName = normalizeApplicantName(name);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalizedName));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
