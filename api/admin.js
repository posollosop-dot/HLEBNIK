import { handleAdmin } from '../lib/handler.js';
export const config = { api: { bodyParser: false } };
export default (req, res) => handleAdmin(req, res, (req.query && req.query.r) || '');
