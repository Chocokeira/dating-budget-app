// Kedua nilai ini memang publik. Data dilindungi oleh Row Level Security di database.
// JANGAN PERNAH menaruh service_role / secret key di aplikasi.
export const SUPABASE_URL = 'https://ogrkfwlbxuurrkqqjwld.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_jgg3ASBCiGKK8rMheI6_jQ_or9z5cvw';

export const INVITE_URL = `${SUPABASE_URL}/functions/v1/invite`;
