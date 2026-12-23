export const fail = (status: number, error: string) => Response.json({ error }, { status });
