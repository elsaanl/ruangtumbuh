import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Target,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Edit3,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Save,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  GOAL_CATEGORIES,
  GOAL_STATUSES,
  type Goal,
  type GoalCategory,
  type GoalMilestone,
  type GoalPriority,
  type GoalStatus,
  type QuarterlyPlan,
} from '../types/database';
import {
  MONTH_NAMES_ID,
  getCurrentQuarter,
  getErrorMessage,
  getQuarterMonths,
} from '../lib/utils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Field';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  ProgressBar,
} from '../components/ui/Primitives';

export function PlanningPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const currentQ = useMemo(() => getCurrentQuarter(), []);
  const [year, setYear] = useState(currentQ.year);
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4>(currentQ.quarter);

  const [plan, setPlan] = useState<QuarterlyPlan | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [milestones, setMilestones] = useState<GoalMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);

  // Plan modal
  const [planTitle, setPlanTitle] = useState('');
  const [planTheme, setPlanTheme] = useState('');
  const [creatingPlan, setCreatingPlan] = useState(false);

  // Review state
  const [reviewForm, setReviewForm] = useState({
    review_accomplishments: '',
    review_unachieved: '',
    review_obstacles: '',
    review_lessons: '',
    review_improvements: '',
  });
  const [savingReview, setSavingReview] = useState(false);

  // Goal modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalForm, setGoalForm] = useState({
    title: '',
    description: '',
    category: 'Personal Development' as GoalCategory,
    target_outcome: '',
    starting_value: '',
    target_value: '',
    unit: '',
    deadline: '',
    priority: 'medium' as GoalPriority,
    status: 'Not Started' as GoalStatus,
    progress_percentage: 0,
  });
  const [savingGoal, setSavingGoal] = useState(false);

  // Milestone quick add
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneType, setNewMilestoneType] = useState<'monthly' | 'weekly'>('monthly');
  const [newMilestoneMonth, setNewMilestoneMonth] = useState<number>(getQuarterMonths(quarter).start);
  const [newMilestoneWeek, setNewMilestoneWeek] = useState<number>(1);
  const [selectedParentMilestone, setSelectedParentMilestone] = useState<string>('');

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'goal' | 'milestone'; id: string; label: string } | null>(null);

  const qInfo = useMemo(() => getQuarterMonths(quarter), [quarter]);

  const loadPlan = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data: planData, error: planErr } = await supabase
        .from('quarterly_plans')
        .select('*')
        .eq('user_id', user.id)
        .eq('year', year)
        .eq('quarter', quarter)
        .maybeSingle();
      if (planErr) throw planErr;

      const currentPlan = planData as QuarterlyPlan | null;
      setPlan(currentPlan);

      if (currentPlan) {
        setReviewForm({
          review_accomplishments: currentPlan.review_accomplishments || '',
          review_unachieved: currentPlan.review_unachieved || '',
          review_obstacles: currentPlan.review_obstacles || '',
          review_lessons: currentPlan.review_lessons || '',
          review_improvements: currentPlan.review_improvements || '',
        });

        const { data: goalsData, error: gErr } = await supabase
          .from('goals')
          .select('*')
          .eq('user_id', user.id)
          .eq('quarterly_plan_id', currentPlan.id)
          .order('created_at', { ascending: true });
        if (gErr) throw gErr;
        const gList = (goalsData as Goal[]) || [];
        setGoals(gList);

        if (gList.length > 0) {
          const goalIds = gList.map((g) => g.id);
          const { data: msData, error: mErr } = await supabase
            .from('goal_milestones')
            .select('*')
            .eq('user_id', user.id)
            .in('goal_id', goalIds)
            .order('created_at', { ascending: true });
          if (mErr) throw mErr;
          setMilestones((msData as GoalMilestone[]) || []);
          setExpandedGoalId((prev) => prev || gList[0].id);
        } else {
          setMilestones([]);
        }
      } else {
        setGoals([]);
        setMilestones([]);
      }
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [user, year, quarter, showToast]);

  useEffect(() => {
    setNewMilestoneMonth(getQuarterMonths(quarter).start);
    loadPlan();
  }, [loadPlan, quarter]);

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreatingPlan(true);
    try {
      const { data, error } = await supabase
        .from('quarterly_plans')
        .insert({
          user_id: user.id,
          year,
          quarter,
          title: planTitle.trim() || `Rencana Q${quarter} ${year}`,
          theme: planTheme.trim() || null,
          status: 'active',
        })
        .select()
        .single();
      if (error) throw error;
      setPlan(data as QuarterlyPlan);
      setPlanTitle('');
      setPlanTheme('');
      showToast(`Rencana Q${quarter} ${year} berhasil dibuat.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setCreatingPlan(false);
    }
  };

  const openNewGoal = () => {
    setEditingGoal(null);
    setGoalForm({
      title: '',
      description: '',
      category: 'Personal Development',
      target_outcome: '',
      starting_value: '',
      target_value: '',
      unit: '',
      deadline: '',
      priority: 'medium',
      status: 'Not Started',
      progress_percentage: 0,
    });
    setGoalModalOpen(true);
  };

  const openEditGoal = (g: Goal) => {
    setEditingGoal(g);
    setGoalForm({
      title: g.title,
      description: g.description || '',
      category: g.category,
      target_outcome: g.target_outcome || '',
      starting_value: g.starting_value !== null ? String(g.starting_value) : '',
      target_value: g.target_value !== null ? String(g.target_value) : '',
      unit: g.unit || '',
      deadline: g.deadline || '',
      priority: g.priority,
      status: g.status,
      progress_percentage: g.progress_percentage,
    });
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !plan) return;
    if (!goalForm.title.trim()) {
      showToast('Judul target wajib diisi.', 'error');
      return;
    }
    setSavingGoal(true);
    try {
      const payload = {
        user_id: user.id,
        quarterly_plan_id: plan.id,
        title: goalForm.title.trim(),
        description: goalForm.description.trim() || null,
        category: goalForm.category,
        target_outcome: goalForm.target_outcome.trim() || null,
        starting_value: goalForm.starting_value !== '' ? Number(goalForm.starting_value) : null,
        target_value: goalForm.target_value !== '' ? Number(goalForm.target_value) : null,
        unit: goalForm.unit.trim() || null,
        deadline: goalForm.deadline || null,
        priority: goalForm.priority,
        status: goalForm.status,
        progress_percentage: Math.max(0, Math.min(100, Number(goalForm.progress_percentage) || 0)),
      };

      if (editingGoal) {
        const { data, error } = await supabase
          .from('goals')
          .update(payload)
          .eq('id', editingGoal.id)
          .select()
          .single();
        if (error) throw error;
        setGoals((prev) => prev.map((g) => (g.id === editingGoal.id ? (data as Goal) : g)));
        showToast('Target diperbarui.', 'success');
      } else {
        const { data, error } = await supabase
          .from('goals')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        const created = data as Goal;
        setGoals((prev) => [...prev, created]);
        setExpandedGoalId(created.id);
        showToast('Target baru ditambahkan.', 'success');
      }
      setGoalModalOpen(false);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingGoal(false);
    }
  };

  // Recalculate goal progress based on its milestones
  const syncGoalProgressFromMilestones = async (goalId: string, updatedMilestones: GoalMilestone[]) => {
    const goalMs = updatedMilestones.filter((m) => m.goal_id === goalId);
    if (goalMs.length === 0) return;
    const doneCount = goalMs.filter((m) => m.is_completed).length;
    const pct = Math.round((doneCount / goalMs.length) * 100);
    const nextStatus: GoalStatus = pct === 100 ? 'Completed' : pct > 0 ? 'In Progress' : 'Not Started';

    const { data, error } = await supabase
      .from('goals')
      .update({ progress_percentage: pct, status: nextStatus })
      .eq('id', goalId)
      .select()
      .single();
    if (!error && data) {
      setGoals((prev) => prev.map((g) => (g.id === goalId ? (data as Goal) : g)));
    }
  };

  const handleAddMilestone = async (goalId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newMilestoneTitle.trim()) return;
    try {
      const { data, error } = await supabase
        .from('goal_milestones')
        .insert({
          user_id: user.id,
          goal_id: goalId,
          parent_milestone_id: newMilestoneType === 'weekly' && selectedParentMilestone ? selectedParentMilestone : null,
          milestone_type: newMilestoneType,
          title: newMilestoneTitle.trim(),
          month_number: newMilestoneType === 'monthly' ? newMilestoneMonth : null,
          week_number: newMilestoneType === 'weekly' ? newMilestoneWeek : null,
          is_completed: false,
        })
        .select()
        .single();
      if (error) throw error;
      const next = [...milestones, data as GoalMilestone];
      setMilestones(next);
      setNewMilestoneTitle('');
      await syncGoalProgressFromMilestones(goalId, next);
      showToast('Milestone ditambahkan.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleToggleMilestone = async (ms: GoalMilestone) => {
    const nextDone = !ms.is_completed;
    const { data, error } = await supabase
      .from('goal_milestones')
      .update({ is_completed: nextDone, completed_at: nextDone ? new Date().toISOString() : null })
      .eq('id', ms.id)
      .select()
      .single();
    if (error) {
      showToast(getErrorMessage(error), 'error');
      return;
    }
    const next = milestones.map((m) => (m.id === ms.id ? (data as GoalMilestone) : m));
    setMilestones(next);
    await syncGoalProgressFromMilestones(ms.goal_id, next);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const table = deleteTarget.type === 'goal' ? 'goals' : 'goal_milestones';
    const { error } = await supabase.from(table).delete().eq('id', deleteTarget.id);
    if (error) {
      showToast(getErrorMessage(error), 'error');
      return;
    }
    if (deleteTarget.type === 'goal') {
      setGoals((prev) => prev.filter((g) => g.id !== deleteTarget.id));
      setMilestones((prev) => prev.filter((m) => m.goal_id !== deleteTarget.id));
    } else {
      const targetMs = milestones.find((m) => m.id === deleteTarget.id);
      const next = milestones.filter((m) => m.id !== deleteTarget.id && m.parent_milestone_id !== deleteTarget.id);
      setMilestones(next);
      if (targetMs) await syncGoalProgressFromMilestones(targetMs.goal_id, next);
    }
    setDeleteTarget(null);
    showToast('Berhasil dihapus.', 'success');
  };

  const handleSaveReview = async () => {
    if (!plan) return;
    setSavingReview(true);
    try {
      const { data, error } = await supabase
        .from('quarterly_plans')
        .update({
          ...reviewForm,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', plan.id)
        .select()
        .single();
      if (error) throw error;
      setPlan(data as QuarterlyPlan);
      showToast('Review kuartalan tersimpan.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingReview(false);
    }
  };

  const overallProgress = useMemo(() => {
    if (goals.length === 0) return 0;
    const sum = goals.reduce((acc, g) => acc + g.progress_percentage, 0);
    return Math.round(sum / goals.length);
  }, [goals]);

  const statusBadgeColor = (status: GoalStatus) => {
    switch (status) {
      case 'Completed':
        return 'bg-[#EEF1E8] text-[#4C5939]';
      case 'In Progress':
        return 'bg-[#FBF4E2] text-[#8C6B23]';
      case 'Paused':
        return 'bg-[#F2ECE4] text-[#6D645B]';
      case 'Cancelled':
        return 'bg-[#F9EAE7] text-[#9E4539]';
      default:
        return 'bg-[#FAF7F2] text-[#897F75] border border-[#EAE3DA]';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Quarter Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-serif-heading text-2xl sm:text-3xl font-semibold text-[#403831]">
            Quarterly Planning
          </h2>
          <p className="text-sm text-[#897F75] mt-0.5">
            Rencanakan target dalam siklus 3 bulan, pecah ke milestone bulanan &amp; aksi mingguan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24"
            aria-label="Pilih tahun"
          >
            {[currentQ.year - 1, currentQ.year, currentQ.year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
          <div className="inline-flex bg-white border border-[#EAE3DA] rounded-xl p-1">
            {([1, 2, 3, 4] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuarter(q)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  quarter === q ? 'bg-[#C77D63] text-white' : 'text-[#897F75] hover:text-[#403831]'
                }`}
              >
                Q{q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Memuat rencana kuartal..." />
      ) : !plan ? (
        <Card padding="lg">
          <EmptyState
            icon={<Target className="w-6 h-6" />}
            title={`Belum ada rencana untuk Q${quarter} ${year} (${qInfo.label})`}
            description="Mulai dengan membuat tema fokus untuk 3 bulan ini, lalu tambahkan target utama."
          />
          <form onSubmit={handleCreatePlan} className="max-w-md mx-auto mt-5 space-y-3">
            <Input
              label="Judul Rencana"
              placeholder={`Contoh: Fokus Q${quarter} ${year}`}
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
            />
            <Input
              label="Tema Kuartal (opsional)"
              placeholder="Contoh: Konsistensi & Kesehatan"
              value={planTheme}
              onChange={(e) => setPlanTheme(e.target.value)}
            />
            <Button type="submit" loading={creatingPlan} className="w-full" icon={<Plus className="w-4 h-4" />}>
              Buat Rencana Q{quarter} {year}
            </Button>
          </form>
        </Card>
      ) : (
        <>
          {/* Plan Summary Card */}
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-[#F7ECE6] text-[#9A543C]">
                    Q{quarter} {year} • {qInfo.label}
                  </Badge>
                  {plan.theme && (
                    <Badge className="bg-[#EEF1E8] text-[#4C5939]">{plan.theme}</Badge>
                  )}
                </div>
                <h3 className="font-serif-heading text-xl font-semibold text-[#403831]">
                  {plan.title}
                </h3>
                <p className="text-xs text-[#897F75]">
                  {goals.filter((g) => g.status === 'Completed').length} dari {goals.length} target selesai
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-36 space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#897F75]">Progres</span>
                    <span className="font-bold text-[#403831]">{overallProgress}%</span>
                  </div>
                  <ProgressBar value={overallProgress} color="#A3B18A" />
                </div>
                <Button onClick={openNewGoal} icon={<Plus className="w-4 h-4" />}>
                  Tambah Target
                </Button>
              </div>
            </div>
          </Card>

          {/* Goals List */}
          {goals.length === 0 ? (
            <EmptyState
              icon={<Target className="w-5 h-5" />}
              title="Belum ada target di kuartal ini"
              description="Tambahkan 2–4 target yang bermakna dan terukur agar tetap fokus."
              action={
                <Button onClick={openNewGoal} size="sm" icon={<Plus className="w-4 h-4" />}>
                  Buat Target Pertama
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {goals.map((goal) => {
                const isExpanded = expandedGoalId === goal.id;
                const goalMs = milestones.filter((m) => m.goal_id === goal.id);
                const monthlyMs = goalMs.filter((m) => m.milestone_type === 'monthly');
                const weeklyMs = goalMs.filter((m) => m.milestone_type === 'weekly');

                return (
                  <Card key={goal.id} padding="none" className="overflow-hidden">
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                          className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <span className="mt-1 text-[#897F75]">
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <h4 className="text-base font-semibold text-[#403831]">{goal.title}</h4>
                              <Badge className={statusBadgeColor(goal.status)}>{goal.status}</Badge>
                              <Badge className="bg-white border border-[#EAE3DA] text-[#897F75]">
                                {goal.category}
                              </Badge>
                              <Badge className="bg-[#FAF7F2] text-[#897F75]">
                                Prioritas: {goal.priority}
                              </Badge>
                            </div>
                            {goal.description && (
                              <p className="text-xs text-[#897F75] mb-2">{goal.description}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#897F75]">
                              {goal.target_outcome && <span>Target: {goal.target_outcome}</span>}
                              {goal.target_value !== null && (
                                <span>
                                  Ukuran: {goal.starting_value ?? 0} → {goal.target_value} {goal.unit || ''}
                                </span>
                              )}
                              {goal.deadline && <span>Deadline: {goal.deadline}</span>}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditGoal(goal)}
                            className="p-1.5 rounded-lg text-[#897F75] hover:text-[#403831] hover:bg-[#FAF7F2] cursor-pointer"
                            aria-label="Edit target"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ type: 'goal', id: goal.id, label: goal.title })}
                            className="p-1.5 rounded-lg text-[#897F75] hover:text-[#B85C4F] hover:bg-[#F9EAE7] cursor-pointer"
                            aria-label="Hapus target"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 pl-6 flex items-center gap-3">
                        <ProgressBar value={goal.progress_percentage} color="#C77D63" height="sm" className="flex-1" />
                        <span className="text-xs font-semibold text-[#403831] w-10 text-right">
                          {goal.progress_percentage}%
                        </span>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-[#EAE3DA] bg-[#FAF7F2]/70 p-5 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Monthly Milestones */}
                          <div className="space-y-2">
                            <h5 className="text-xs font-semibold text-[#403831] uppercase tracking-wider">
                              Milestone Bulanan ({monthlyMs.length})
                            </h5>
                            {monthlyMs.length === 0 ? (
                              <p className="text-xs text-[#897F75]">Belum ada milestone bulanan.</p>
                            ) : (
                              monthlyMs.map((ms) => (
                                <div
                                  key={ms.id}
                                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-[#EAE3DA]"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleToggleMilestone(ms)}
                                    className="mt-0.5 cursor-pointer shrink-0"
                                  >
                                    {ms.is_completed ? (
                                      <CheckCircle2 className="w-4 h-4 text-[#6B804F]" />
                                    ) : (
                                      <Circle className="w-4 h-4 text-[#C7BCB0]" />
                                    )}
                                  </button>
                                  <div className="flex-1 min-w-0">
                                    <p className={`text-xs font-medium ${ms.is_completed ? 'line-through text-[#897F75]' : 'text-[#403831]'}`}>
                                      {ms.title}
                                    </p>
                                    {ms.month_number && (
                                      <span className="text-[10px] text-[#897F75]">
                                        Bulan: {MONTH_NAMES_ID[ms.month_number - 1]}
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget({ type: 'milestone', id: ms.id, label: ms.title })}
                                    className="text-[#A99F95] hover:text-[#B85C4F] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))
                            )}
                          </div>

                          {/* Weekly Action Steps */}
                          <div className="space-y-2">
                            <h5 className="text-xs font-semibold text-[#403831] uppercase tracking-wider">
                              Aksi Mingguan ({weeklyMs.length})
                            </h5>
                            {weeklyMs.length === 0 ? (
                              <p className="text-xs text-[#897F75]">Belum ada langkah aksi mingguan.</p>
                            ) : (
                              weeklyMs.map((ms) => (
                                <div
                                  key={ms.id}
                                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-[#EAE3DA]"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleToggleMilestone(ms)}
                                    className="mt-0.5 cursor-pointer shrink-0"
                                  >
                                    {ms.is_completed ? (
                                      <CheckCircle2 className="w-4 h-4 text-[#6B804F]" />
                                    ) : (
                                      <Circle className="w-4 h-4 text-[#C7BCB0]" />
                                    )}
                                  </button>
                                  <div className="flex-1 min-w-0">
                                    <p className={`text-xs font-medium ${ms.is_completed ? 'line-through text-[#897F75]' : 'text-[#403831]'}`}>
                                      {ms.title}
                                    </p>
                                    {ms.week_number && (
                                      <span className="text-[10px] text-[#897F75]">Minggu ke-{ms.week_number}</span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget({ type: 'milestone', id: ms.id, label: ms.title })}
                                    className="text-[#A99F95] hover:text-[#B85C4F] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        {/* Add Milestone Form */}
                        <form
                          onSubmit={(e) => handleAddMilestone(goal.id, e)}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-3 border-t border-[#EAE3DA]"
                        >
                          <div className="sm:col-span-3">
                            <Select
                              value={newMilestoneType}
                              onChange={(e) => setNewMilestoneType(e.target.value as 'monthly' | 'weekly')}
                            >
                              <option value="monthly">Milestone Bulanan</option>
                              <option value="weekly">Aksi Mingguan</option>
                            </Select>
                          </div>
                          {newMilestoneType === 'monthly' ? (
                            <div className="sm:col-span-2">
                              <Select
                                value={newMilestoneMonth}
                                onChange={(e) => setNewMilestoneMonth(Number(e.target.value))}
                              >
                                {qInfo.months.map((m) => (
                                  <option key={m} value={m}>
                                    {MONTH_NAMES_ID[m - 1]}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          ) : (
                            <div className="sm:col-span-2">
                              <Select
                                value={newMilestoneWeek}
                                onChange={(e) => setNewMilestoneWeek(Number(e.target.value))}
                              >
                                {[1, 2, 3, 4, 5].map((w) => (
                                  <option key={w} value={w}>
                                    Minggu {w}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          )}
                          <div className="sm:col-span-5">
                            <Input
                              placeholder="Tulis milestone atau langkah aksi..."
                              value={newMilestoneTitle}
                              onChange={(e) => setNewMilestoneTitle(e.target.value)}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Button type="submit" size="md" className="w-full" icon={<Plus className="w-4 h-4" />}>
                              Tambah
                            </Button>
                          </div>
                          {newMilestoneType === 'weekly' && monthlyMs.length > 0 && (
                            <div className="sm:col-span-12">
                              <Select
                                value={selectedParentMilestone}
                                onChange={(e) => setSelectedParentMilestone(e.target.value)}
                              >
                                <option value="">Tautkan ke milestone bulanan (opsional)</option>
                                {monthlyMs.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.title}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          )}
                        </form>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          {/* Quarterly Review Questions */}
          <Card>
            <CardHeader
              title={`Review Akhir Kuartal Q${quarter} ${year}`}
              subtitle="Refleksikan pencapaian, hambatan, dan pembelajaran untuk kuartal berikutnya."
              icon={<BookOpen className="w-4 h-4" />}
              action={
                <Button size="sm" onClick={handleSaveReview} loading={savingReview} icon={<Save className="w-3.5 h-3.5" />}>
                  Simpan Review
                </Button>
              }
            />
            <div className="space-y-4">
              <Textarea
                label="1. Apa yang berhasil aku capai di kuartal ini?"
                value={reviewForm.review_accomplishments}
                onChange={(e) => setReviewForm((p) => ({ ...p, review_accomplishments: e.target.value }))}
              />
              <Textarea
                label="2. Target mana yang belum tercapai?"
                value={reviewForm.review_unachieved}
                onChange={(e) => setReviewForm((p) => ({ ...p, review_unachieved: e.target.value }))}
              />
              <Textarea
                label="3. Hambatan apa yang aku hadapi?"
                value={reviewForm.review_obstacles}
                onChange={(e) => setReviewForm((p) => ({ ...p, review_obstacles: e.target.value }))}
              />
              <Textarea
                label="4. Pelajaran penting apa yang aku dapatkan?"
                value={reviewForm.review_lessons}
                onChange={(e) => setReviewForm((p) => ({ ...p, review_lessons: e.target.value }))}
              />
              <Textarea
                label="5. Apa yang perlu diperbaiki di kuartal berikutnya?"
                value={reviewForm.review_improvements}
                onChange={(e) => setReviewForm((p) => ({ ...p, review_improvements: e.target.value }))}
              />
            </div>
          </Card>
        </>
      )}

      {/* Goal Create/Edit Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Target Kuartal' : 'Tambah Target Baru'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <Input
            label="Judul Target"
            placeholder="Contoh: Membaca 6 buku non-fiksi"
            value={goalForm.title}
            onChange={(e) => setGoalForm((p) => ({ ...p, title: e.target.value }))}
            required
          />
          <Textarea
            label="Deskripsi (opsional)"
            value={goalForm.description}
            onChange={(e) => setGoalForm((p) => ({ ...p, description: e.target.value }))}
            rows={2}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Kategori"
              value={goalForm.category}
              onChange={(e) => setGoalForm((p) => ({ ...p, category: e.target.value as GoalCategory }))}
            >
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              label="Prioritas"
              value={goalForm.priority}
              onChange={(e) => setGoalForm((p) => ({ ...p, priority: e.target.value as GoalPriority }))}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </div>
          <Input
            label="Target Outcome"
            placeholder="Contoh: Menyelesaikan 6 buku dan menulis ringkasan"
            value={goalForm.target_outcome}
            onChange={(e) => setGoalForm((p) => ({ ...p, target_outcome: e.target.value }))}
          />
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Nilai Awal"
              type="number"
              step="any"
              placeholder="0"
              value={goalForm.starting_value}
              onChange={(e) => setGoalForm((p) => ({ ...p, starting_value: e.target.value }))}
            />
            <Input
              label="Nilai Target"
              type="number"
              step="any"
              placeholder="6"
              value={goalForm.target_value}
              onChange={(e) => setGoalForm((p) => ({ ...p, target_value: e.target.value }))}
            />
            <Input
              label="Satuan"
              placeholder="buku / km / Rp"
              value={goalForm.unit}
              onChange={(e) => setGoalForm((p) => ({ ...p, unit: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Deadline"
              type="date"
              value={goalForm.deadline}
              onChange={(e) => setGoalForm((p) => ({ ...p, deadline: e.target.value }))}
            />
            <Select
              label="Status"
              value={goalForm.status}
              onChange={(e) => setGoalForm((p) => ({ ...p, status: e.target.value as GoalStatus }))}
            >
              {GOAL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <label className="font-medium text-[#403831]">Progres Manual</label>
              <span className="font-semibold text-[#C77D63]">{goalForm.progress_percentage}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={goalForm.progress_percentage}
              onChange={(e) => setGoalForm((p) => ({ ...p, progress_percentage: Number(e.target.value) }))}
              className="warm-slider w-full"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setGoalModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={savingGoal}>
              {editingGoal ? 'Simpan Perubahan' : 'Simpan Target'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Konfirmasi Hapus"
        message={`Hapus "${deleteTarget?.label}"? Tindakan ini tidak dapat dibatalkan.`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
