import type { Express, IncomingMessage, ServerResponse } from 'express';

export declare function createApiApp(): Express;
export default function handler(req: IncomingMessage, res: ServerResponse): void;
