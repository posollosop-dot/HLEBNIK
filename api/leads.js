import { handleLeads } from '../lib/handler.js';
export const config = { api: { bodyParser: false } };
export default (req, res) => handleLeads(req, res);
