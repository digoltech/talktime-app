import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Modal, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

import type { Lead, LeadIntelligence, LeadSource, PurchaseTimeline } from '@/types/crm/lead.types';
import type { Customer } from '@/types/customer.types';

import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import customersService from '@/services/crm/customers.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';
import { Button } from '@/components/ui/Button';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { PickerField, PickerModal } from '@/components/ui/PickerModal';

const stages = ['NEW_LEAD', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'PROPOSAL_SENT', 'WON', 'LOST'] as const;
const leadSourceItems: { label: string; value: LeadSource }[] = [
  { label: 'Website Form', value: 'WEBSITE_FORM' },
  { label: 'WhatsApp Message', value: 'WHATSAPP_MESSAGE' },
  { label: 'Instagram DM', value: 'INSTAGRAM_DM' },
  { label: 'Facebook Ad', value: 'FACEBOOK_AD' },
  { label: 'Phone Call', value: 'PHONE_CALL' },
  { label: 'Walk-in Entry', value: 'WALK_IN_ENTRY' },
  { label: 'Referral', value: 'REFERRAL' },
];
const purchaseTimelineItems: { label: string; value: PurchaseTimeline }[] = [
  { label: 'Immediate', value: 'IMMEDIATE' },
  { label: 'Within 7 Days', value: 'WITHIN_7_DAYS' },
  { label: 'Within 30 Days', value: 'WITHIN_30_DAYS' },
  { label: 'Within 90 Days', value: 'WITHIN_90_DAYS' },
  { label: 'Exploring', value: 'EXPLORING' },
  { label: 'Unknown', value: 'UNKNOWN' },
];

const formatLabel = (value?: string | null) => (value ? value.replaceAll('_', ' ') : '');

export default function LeadProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken, role } = useAuth();
  const [lead, setLead] = useState<Lead | null>(null);
  const [status, setStatus] = useState<string>('NEW_LEAD');
  const [leadSource, setLeadSource] = useState<LeadSource | ''>('');
  const [sourcePickerVisible, setSourcePickerVisible] = useState(false);
  const [timelinePickerVisible, setTimelinePickerVisible] = useState(false);
  const [purchaseTimeline, setPurchaseTimeline] = useState<PurchaseTimeline | ''>('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [budgetNotes, setBudgetNotes] = useState('');
  const [winReason, setWinReason] = useState('');
  const [lossReason, setLossReason] = useState('');
  const [qualificationNotes, setQualificationNotes] = useState('');
  const [isDecisionMaker, setIsDecisionMaker] = useState<boolean | null>(null);
  const [ownerId, setOwnerId] = useState<string | undefined>();
  const [ownerName, setOwnerName] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [timelineNote, setTimelineNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingDetails, setSavingDetails] = useState(false);
  const [savingTimelineNote, setSavingTimelineNote] = useState(false);
  const [customerModal, setCustomerModal] = useState(false);
  const [customerDetails, setCustomerDetails] = useState<Customer | null>(null);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [intelligence, setIntelligence] = useState<LeadIntelligence | null>(null);
  const [actingRecommendationId, setActingRecommendationId] = useState<number | null>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const canReassignOwner = role === 'ADMIN' || role === 'STORE_MANAGER';
  const currentStage = lead?.pipelineStage || lead?.status || status;
  const stageIndex = stages.indexOf((currentStage as any) || 'NEW_LEAD');
  const isOverdue =
    !!lead?.nextFollowUp &&
    new Date(lead.nextFollowUp).getTime() < Date.now() &&
    !['WON', 'LOST'].includes(currentStage);

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    try {
      const res = await leadsService.getById<any>(id, { accessToken });
      const loadedLead = (res.data?.data || null) as Lead | null;
      setLead(loadedLead);
      setStatus((loadedLead?.pipelineStage || loadedLead?.status || 'NEW_LEAD') as string);
      setLeadSource((loadedLead?.leadSource as LeadSource) || 'WALK_IN_ENTRY');
      setOwnerId(loadedLead?.ownerId ? String(loadedLead.ownerId) : undefined);
      setOwnerName(loadedLead?.owner?.name || '');
      setBudgetMin(
        loadedLead?.budgetMin !== null && loadedLead?.budgetMin !== undefined ? String(loadedLead.budgetMin) : '',
      );
      setBudgetMax(
        loadedLead?.budgetMax !== null && loadedLead?.budgetMax !== undefined ? String(loadedLead.budgetMax) : '',
      );
      setBudgetNotes(loadedLead?.budgetNotes || '');
      setWinReason(loadedLead?.winReason || '');
      setLossReason(loadedLead?.lossReason || '');
      setPurchaseTimeline((loadedLead?.purchaseTimeline as PurchaseTimeline) || '');
      setQualificationNotes(loadedLead?.qualificationNotes || '');
      setIsDecisionMaker(typeof loadedLead?.isDecisionMaker === 'boolean' ? loadedLead.isDecisionMaker : null);
      setFollowUpDate('');
      const intelligenceRes = await leadsService.getIntelligence<any>(id, { accessToken });
      setIntelligence((intelligenceRes.data?.data || null) as LeadIntelligence | null);
    } catch (error) {
      notifyError(error, { title: 'Failed to load lead' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id, accessToken]);

  const selectedLeadSourceLabel = useMemo(
    () => leadSourceItems.find(item => item.value === leadSource)?.label,
    [leadSource],
  );
  const selectedTimelineLabel = useMemo(
    () => purchaseTimelineItems.find(item => item.value === purchaseTimeline)?.label,
    [purchaseTimeline],
  );

  const updateStatus = async () => {
    if (!accessToken || !id) return;
    if (status === 'LOST' && !lossReason.trim()) {
      notifyError('Loss reason is required when marking a lead as lost', { title: 'Validation error' });
      return;
    }
    try {
      await leadsService.updateStatus(
        id,
        {
          status,
          ...(status === 'WON' ? { winReason: winReason.trim() || undefined } : {}),
          ...(status === 'LOST' ? { lossReason: lossReason.trim() } : {}),
        },
        { accessToken },
      );
      notifySuccess('Lead pipeline updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to update pipeline' });
    }
  };

  const saveLeadDetails = async () => {
    if (!accessToken || !id) return;
    setSavingDetails(true);
    try {
      await leadsService.update(
        id,
        {
          leadSource: leadSource || undefined,
          ownerId: canReassignOwner ? (ownerId ? Number(ownerId) : null) : undefined,
          budgetMin: budgetMin ? Number(budgetMin) : undefined,
          budgetMax: budgetMax ? Number(budgetMax) : undefined,
          budgetNotes: budgetNotes || undefined,
          winReason: winReason || undefined,
          lossReason: lossReason || undefined,
          purchaseTimeline: purchaseTimeline || undefined,
          isDecisionMaker: typeof isDecisionMaker === 'boolean' ? isDecisionMaker : undefined,
          qualificationNotes: qualificationNotes || undefined,
        },
        { accessToken },
      );
      notifySuccess('Lead details updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to update lead' });
    } finally {
      setSavingDetails(false);
    }
  };

  const schedule = async () => {
    if (!accessToken || !id || !followUpDate) return;
    try {
      await leadsService.updateFollowUp(id, { followUpDate, note: followUpNote || undefined }, { accessToken });
      notifySuccess('Follow-up scheduled');
      setFollowUpNote('');
      setFollowUpDate('');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to schedule follow-up' });
    }
  };

  const addTimelineNote = async () => {
    if (!accessToken || !id || !timelineNote.trim()) return;
    setSavingTimelineNote(true);
    try {
      await leadsService.addNote(id, { note: timelineNote.trim() }, { accessToken });
      notifySuccess('Lead note added');
      setTimelineNote('');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to add lead note' });
    } finally {
      setSavingTimelineNote(false);
    }
  };

  const openCustomerModal = async () => {
    if (!accessToken || !lead?.customer?.id) return;
    setCustomerModal(true);
    setCustomerLoading(true);
    try {
      const res = await customersService.getById<any>(lead.customer.id, { accessToken });
      setCustomerDetails((res.data?.data || null) as Customer | null);
    } catch (error) {
      notifyError(error, { title: 'Failed to load customer details' });
    } finally {
      setCustomerLoading(false);
    }
  };

  const confirmDeleteLead = async () => {
    if (!accessToken || !id) return;
    try {
      await leadsService.remove(id, { accessToken });
      notifySuccess('Lead deleted');
      setDeleteModalVisible(false);
      router.replace('/(tabs)/sales/leads' as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to delete lead' });
    }
  };

  const recomputeScore = async () => {
    if (!accessToken || !id) return;
    try {
      await leadsService.recomputeScore(id, { accessToken });
      notifySuccess('Lead score updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to recompute score' });
    }
  };

  const actRecommendation = async (action: 'CREATE_TASK' | 'DISMISS') => {
    if (!accessToken || !id || !intelligence?.latestRecommendation) return;

    setActingRecommendationId(intelligence.latestRecommendation.id);
    try {
      await leadsService.recommendationAct(
        id,
        intelligence.latestRecommendation.id,
        {
          action,
          note: action === 'CREATE_TASK' ? 'Created from sales lead intelligence panel' : 'Dismissed in sales lead profile',
          assigneeId: canReassignOwner && ownerId ? Number(ownerId) : undefined,
        },
        { accessToken },
      );
      notifySuccess(action === 'CREATE_TASK' ? 'Task created from recommendation' : 'Recommendation dismissed');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to apply recommendation' });
    } finally {
      setActingRecommendationId(null);
    }
  };

  const DetailRow = ({ label, value }: { label: string; value?: string | null }) =>
    value ? (
      <View className="flex-row justify-between py-2 border-b border-gray-100 dark:border-gray-800">
        <Text className="text-xs text-gray-500 dark:text-gray-400 flex-1">{label}</Text>
        <Text className="text-xs text-gray-900 dark:text-white font-medium flex-1 text-right">{value}</Text>
      </View>
    ) : null;

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <Modal visible={customerModal} animationType="slide" transparent onRequestClose={() => setCustomerModal(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6" style={{ maxHeight: '85%' }}>
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-base font-bold text-gray-900 dark:text-white">Customer Details</Text>
              <TouchableOpacity onPress={() => setCustomerModal(false)} className="p-1">
                <MaterialIcons name="close" size={22} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {customerLoading ? (
              <ListSkeleton rows={6} />
            ) : customerDetails ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View className="bg-violet-50 dark:bg-violet-900/20 rounded-xl p-3 mb-4">
                  <Text className="text-lg font-bold text-gray-900 dark:text-white">{customerDetails.name}</Text>
                  <Text className="text-sm text-violet-700 dark:text-violet-300">{customerDetails.phoneNumber}</Text>
                </View>
                <DetailRow label="Role" value={customerDetails.role} />
                <DetailRow label="City" value={customerDetails.city} />
                <DetailRow label="Address" value={customerDetails.address} />
                <DetailRow label="Preferred Payment" value={customerDetails.preferredPaymentMethod} />
                <DetailRow label="Preferred Bank" value={customerDetails.preferredPaymentBank} />
              </ScrollView>
            ) : (
              <Text className="text-gray-500 dark:text-gray-400 text-center py-8">No customer details found.</Text>
            )}
          </View>
        </View>
      </Modal>

      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? (
          <ListSkeleton rows={6} />
        ) : !lead ? (
          <Text className="text-gray-600 dark:text-gray-300">Lead not found.</Text>
        ) : (
          <>
            <Pressable
              onPress={openCustomerModal}
              className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4 active:opacity-75"
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-row items-center flex-1">
                  <View className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
                    <MaterialIcons name="person-search" size={20} color="#6D00D9" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-lg font-semibold text-gray-900 dark:text-white">
                      {lead.customer?.name || `Lead #${lead.id}`}
                    </Text>
                    <Text className="text-sm text-gray-600 dark:text-gray-300 mt-0.5">
                      {lead.customer?.phoneNumber || 'No phone'}
                    </Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-2">
                  <Text className="text-xs px-2 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">
                    {formatLabel(currentStage)}
                  </Text>
                  <MaterialIcons name="chevron-right" size={18} color="#9CA3AF" />
                </View>
              </View>

              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-3">
                {[lead.brand, lead.model, lead.color].filter(Boolean).join(' • ') || 'General inquiry'}
              </Text>
              <View className="flex-row flex-wrap mt-2">
                {!!lead.leadSource && (
                  <Text className="text-xs px-2 py-1 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 mr-2 mb-1">
                    {formatLabel(lead.leadSource)}
                  </Text>
                )}
                {!!lead.owner?.name && (
                  <Text className="text-xs px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 mr-2 mb-1">
                    Owner: {lead.owner.name}
                  </Text>
                )}
                {isOverdue && (
                  <Text className="text-xs px-2 py-1 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 mb-1">
                    Follow-up overdue
                  </Text>
                )}
              </View>
              {!!lead.convertedToCustomerAt && (
                <View className="mt-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 p-3 border border-emerald-200 dark:border-emerald-800">
                  <Text className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Converted to customer on {new Date(lead.convertedToCustomerAt).toLocaleString()}
                  </Text>
                </View>
              )}
            </Pressable>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white">CRM Intelligence</Text>
                <Pressable onPress={recomputeScore}>
                  <Text className="text-xs font-semibold text-violet-600">Recompute</Text>
                </Pressable>
              </View>
              {!!intelligence?.latestRecommendation ? (
                <>
                  <Text className="text-sm text-gray-700 dark:text-gray-300">
                    Next Action: {intelligence.latestRecommendation.recommendedAction}
                  </Text>
                  <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Confidence {intelligence.latestRecommendation.confidence}% • Priority {intelligence.latestRecommendation.priority}
                  </Text>
                </>
              ) : (
                <Text className="text-xs text-gray-500 dark:text-gray-400">No recommendation generated yet.</Text>
              )}

              {!!intelligence?.latestRecommendation && intelligence.latestRecommendation.status === 'OPEN' && (
                <View className="flex-row mt-3">
                  <View className="flex-1 mr-2">
                    <Button
                      title={
                        actingRecommendationId === intelligence.latestRecommendation.id ? 'Working...' : 'Create Task'
                      }
                      variant="primary"
                      size="extra-small"
                      onPress={() => actRecommendation('CREATE_TASK')}
                      disabled={actingRecommendationId === intelligence.latestRecommendation.id}
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      title="Dismiss"
                      variant="outline"
                      size="extra-small"
                      onPress={() => actRecommendation('DISMISS')}
                      disabled={actingRecommendationId === intelligence.latestRecommendation.id}
                    />
                  </View>
                </View>
              )}
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Pipeline Stage</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                <View className="flex-row">
                  {stages.map((stage, idx) => {
                    const isBackward = idx < stageIndex && stage !== 'LOST';
                    const disabled = role === 'EMPLOYEE' && isBackward;
                    return (
                      <Pressable
                        key={stage}
                        disabled={disabled}
                        onPress={() => setStatus(stage)}
                        className={`mr-2 px-3 py-2 rounded-lg ${status === stage ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'} ${disabled ? 'opacity-40' : ''}`}
                      >
                        <Text
                          className={`${status === stage ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
                        >
                          {formatLabel(stage)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
              <View className="flex-row">
                <View className="flex-1 mr-2">
                  <Button title="Save Stage" variant="primary" size="small" onPress={updateStatus} />
                </View>
                <View style={{ width: 120 }}>
                  <Button title="Delete" variant="danger" size="small" onPress={() => setDeleteModalVisible(true)} />
                </View>
              </View>
              {status === 'WON' && (
                <TextInput
                  value={winReason}
                  onChangeText={setWinReason}
                  placeholder="Why was this lead won? (optional)"
                  placeholderTextColor="#9CA3AF"
                  className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700"
                />
              )}
              {status === 'LOST' && (
                <TextInput
                  value={lossReason}
                  onChangeText={setLossReason}
                  placeholder="Why was this lead lost? (required)"
                  placeholderTextColor="#9CA3AF"
                  className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700"
                />
              )}
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Qualification & Ownership</Text>

              <PickerField
                label="Lead Source"
                value={selectedLeadSourceLabel}
                onOpen={() => setSourcePickerVisible(true)}
                placeholder="Select lead source"
              />

              <View className="mt-3">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Owner</Text>
                <EmployeeSelector
                  selectedEmployee={ownerId}
                  onSelectEmployee={(employeeId, employeeName) => {
                    if (!canReassignOwner) return;
                    setOwnerId(employeeId);
                    setOwnerName(employeeName || '');
                  }}
                />
                {!canReassignOwner && (
                  <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                    Employees cannot reassign lead owners.
                  </Text>
                )}
                {!!ownerName && (
                  <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">Current owner: {ownerName}</Text>
                )}
              </View>

              <View className="flex-row mt-3">
                <TextInput
                  value={budgetMin}
                  onChangeText={setBudgetMin}
                  placeholder="Budget Min"
                  keyboardType="numeric"
                  placeholderTextColor="#9CA3AF"
                  className="flex-1 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mr-2 border border-gray-200 dark:border-gray-700"
                />
                <TextInput
                  value={budgetMax}
                  onChangeText={setBudgetMax}
                  placeholder="Budget Max"
                  keyboardType="numeric"
                  placeholderTextColor="#9CA3AF"
                  className="flex-1 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700"
                />
              </View>

              <TextInput
                value={budgetNotes}
                onChangeText={setBudgetNotes}
                placeholder="Budget notes"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700"
              />
              <TextInput
                value={winReason}
                onChangeText={setWinReason}
                placeholder="Win reason (optional)"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700"
              />
              <TextInput
                value={lossReason}
                onChangeText={setLossReason}
                placeholder="Loss reason"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700"
              />

              <View className="mt-3">
                <PickerField
                  label="Purchase Timeline"
                  value={selectedTimelineLabel}
                  onOpen={() => setTimelinePickerVisible(true)}
                  placeholder="Select purchase timeline"
                />
              </View>

              <View className="mt-3">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Decision Maker?</Text>
                <View className="flex-row">
                  <Button
                    title="Yes"
                    variant={isDecisionMaker === true ? 'primary' : 'outline'}
                    size="extra-small"
                    onPress={() => setIsDecisionMaker(true)}
                    style={{ marginRight: 8 }}
                  />
                  <Button
                    title="No"
                    variant={isDecisionMaker === false ? 'primary' : 'outline'}
                    size="extra-small"
                    onPress={() => setIsDecisionMaker(false)}
                    style={{ marginRight: 8 }}
                  />
                  <Button
                    title="Unknown"
                    variant={isDecisionMaker === null ? 'secondary' : 'outline'}
                    size="extra-small"
                    onPress={() => setIsDecisionMaker(null)}
                  />
                </View>
              </View>

              <TextInput
                value={qualificationNotes}
                onChangeText={setQualificationNotes}
                placeholder="Qualification notes"
                placeholderTextColor="#9CA3AF"
                multiline
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700 min-h-[100px]"
              />

              <View className="mt-3">
                <Button
                  title={savingDetails ? 'Saving...' : 'Save Lead Details'}
                  variant="secondary"
                  size="small"
                  onPress={saveLeadDetails}
                  loading={savingDetails}
                  disabled={savingDetails}
                />
              </View>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-5">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Schedule Follow-up</Text>
              <TextInput
                value={followUpDate}
                onChangeText={setFollowUpDate}
                placeholder="ISO datetime (e.g. 2026-03-01T10:00:00.000Z)"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <TextInput
                value={followUpNote}
                onChangeText={setFollowUpNote}
                placeholder="Optional note"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <Button title="Schedule" variant="success" size="small" onPress={schedule} />
            </View>

            {!!lead.followUps?.length && (
              <View className="mb-4">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Recent Follow-ups</Text>
                {lead.followUps.map(f => (
                  <View
                    key={f.id}
                    className="bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800 mb-2"
                  >
                    <View className="flex-row items-center justify-between">
                      <Text className="text-xs text-gray-700 dark:text-gray-300">
                        {new Date(f.followUpDate).toLocaleString()}
                      </Text>
                      <Text className="text-[10px] px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                        {f.status}
                      </Text>
                    </View>
                    {!!f.note && <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">{f.note}</Text>}
                  </View>
                ))}
              </View>
            )}

            <View className="mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Activity Timeline</Text>
              <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-3">
                <TextInput
                  value={timelineNote}
                  onChangeText={setTimelineNote}
                  placeholder="Add a quick sales note for this lead"
                  placeholderTextColor="#9CA3AF"
                  multiline
                  className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700 min-h-[88px]"
                />
                <View className="mt-3">
                  <Button
                    title={savingTimelineNote ? 'Saving...' : 'Add Note'}
                    variant="secondary"
                    size="small"
                    onPress={addTimelineNote}
                    loading={savingTimelineNote}
                    disabled={savingTimelineNote || !timelineNote.trim()}
                  />
                </View>
              </View>

              {!!lead.activities?.length ? (
                lead.activities.map(activity => (
                  <View
                    key={activity.id}
                    className="bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800 mb-2"
                  >
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[11px] font-semibold text-violet-600 dark:text-violet-400">
                        {formatLabel(activity.activityType)}
                      </Text>
                      <Text className="text-[11px] text-gray-500 dark:text-gray-400">
                        {new Date(activity.createdAt).toLocaleString()}
                      </Text>
                    </View>
                    {!!activity.description && (
                      <Text className="text-xs text-gray-600 dark:text-gray-300 mt-2">{activity.description}</Text>
                    )}
                  </View>
                ))
              ) : (
                <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800">
                  <Text className="text-xs text-gray-500 dark:text-gray-400">
                    No lead timeline activity yet.
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <PickerModal
        title="Lead Source"
        visible={sourcePickerVisible}
        onClose={() => setSourcePickerVisible(false)}
        onSelect={value => setLeadSource(value as LeadSource)}
        items={leadSourceItems}
      />
      <PickerModal
        title="Purchase Timeline"
        visible={timelinePickerVisible}
        onClose={() => setTimelinePickerVisible(false)}
        onSelect={value => setPurchaseTimeline(value as PurchaseTimeline)}
        items={purchaseTimelineItems}
      />

      <DeleteConfirmationModal
        visible={deleteModalVisible}
        title="Confirm Lead Deletion"
        message="Are you sure you want to delete this lead? This action is irreversible."
        onCancel={() => setDeleteModalVisible(false)}
        onConfirm={confirmDeleteLead}
      />
    </View>
  );
}
