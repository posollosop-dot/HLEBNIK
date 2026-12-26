import { handleSite } from '../lib/handler.js';
export const config = { api: { bodyParser: false } };
export default (req, res) => handleSite(req, res);
