type SimpleResponse = { status: (code: number) => { json: (body: any) => any } };

export function sendError(res: SimpleResponse, code: string, message: string, status = 400, details?: any) {
  return res.status(status).json({ error: { code, message, details } });
}
