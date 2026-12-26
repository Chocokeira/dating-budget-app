import { supabase } from './supabase';

export type Activity = { activity_id: string; plan_id: string; name: string; position: number; planned_amount: number; actual_amount: number };
export type Plan = {
  id: string; title: string; starts_at: string; location: string | null; note: string | null; completed_at: string | null;
  activities: Activity[]; planned: number; actual: number;
};

export async function fetchPlans(from: Date, to: Date, id?: string): Promise<Plan[]> {
  let q = supabase.from('date_plans').select('*').order('starts_at');
  q = id ? q.eq('id', id) : q.gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString());
  const plans = await q;
  if (plans.error) throw plans.error;
  if (!plans.data.length) return [];
  const acts = await supabase.from('activity_budgets').select('*').in('plan_id', plans.data.map((p) => p.id)).order('position');
  if (acts.error) throw acts.error;
  return plans.data.map((p) => {
    const activities = (acts.data as Activity[]).filter((a) => a.plan_id === p.id);
    return {
      ...p, activities,
      planned: activities.reduce((n, a) => n + a.planned_amount, 0),
      actual: activities.reduce((n, a) => n + a.actual_amount, 0),
    } as Plan;
  });
}
