import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Modal, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

import type { Lead, LeadIntelligence } from '@/types/crm/lead.types';
import type { Customer } from '@/types/customer.types';

import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import customersService from '@/services/crm/customers.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';

const statuses = ['PENDING', 'INTERESTED', 'NEGOTIATION', 'WON', 'LOST'];

export default function LeadProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [lead, setLead] = useState<Lead | null>(null);
  const [status, setStatus] = useState('PENDING');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [customerModal, setCustomerModal] = useState(false);
  const [customerDetails, setCustomerDetails] = useState<Customer | null>(null);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [intelligence, setIntelligence] = useState<LeadIntelligence | null>(null);
  const [actingRecommendationId, setActingRecommendationId] = useState<number | null>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    try {
      const res = await leadsService.getById<any>(id, { accessToken });
      setLead((res.data?.data || null) as Lead | null);
      setStatus((res.data?.data?.status || 'PENDING') as string);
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

  const updateStatus = async () => {
    if (!accessToken || !id) return;
    try {
      await leadsService.updateStatus(id, status, { accessToken });
      notifySuccess('Lead status updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to update status' });
    }
  };

  const schedule = async () => {
    if (!accessToken || !id || !followUpDate) return;
    try {
      await leadsService.updateFollowUp(id, { followUpDate, note: followUpNote || undefined }, { accessToken });
      notifySuccess('Follow-up scheduled');
      setFollowUpNote('');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to schedule follow-up' });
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

  const deleteLead = () => {
    if (!accessToken || !id) return;
    setDeleteModalVisible(true);
  };

  const confirmDeleteLead = async () => {
    if (!accessToken || !id) return;
    try {
      await leadsService.remove(id, { accessToken });
      notifySuccess('Lead deleted');
      setDeleteModalVisible(false);
      router.replace('/(tabs)/crm/leads' as any);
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
        { action, note: action === 'CREATE_TASK' ? 'Created from lead intelligence panel' : 'Dismissed in lead profile' },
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
      {/* Customer Detail Modal */}
      <Modal visible={customerModal} animationType="slide" transparent onRequestClose={() => setCustomerModal(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6" style={{ maxHeight: '85%' }}>
            <View className="flex-row items-center justify-between mb-4">
              <View className="flex-row items-center gap-2">
                <View className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center">
                  <MaterialIcons name="person" size={18} color="#6D00D9" />
                </View>
                <Text className="text-base font-bold text-gray-900 dark:text-white">Customer Details</Text>
              </View>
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
                  {!!customerDetails.email && (
                    <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{customerDetails.email}</Text>
                  )}
                </View>

                <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                  Personal Info
                </Text>
                <DetailRow label="Role" value={customerDetails.role} />
                <DetailRow label="City" value={customerDetails.city} />
                <DetailRow label="District" value={customerDetails.district} />
                <DetailRow label="State" value={customerDetails.state} />
                <DetailRow label="Country" value={customerDetails.country} />
                <DetailRow label="Pin Code" value={customerDetails.pinCode} />
                <DetailRow label="Address" value={customerDetails.address} />

                <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 mt-4">
                  Payment Preferences
                </Text>
                <DetailRow label="Payment Method" value={customerDetails.preferredPaymentMethod} />
                <DetailRow label="Preferred Bank" value={customerDetails.preferredPaymentBank} />

                <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 mt-4">
                  Identity
                </Text>
                <DetailRow label="Aadhar" value={customerDetails.aadharCardNumber} />
                <DetailRow label="PAN" value={customerDetails.panCardNumber} />

                <Text className="text-xs text-gray-400 dark:text-gray-500 mt-4">
                  Customer since {new Date(customerDetails.createdAt).toLocaleDateString()}
                </Text>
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
                    {lead.status}
                  </Text>
                  <MaterialIcons name="chevron-right" size={18} color="#9CA3AF" />
                </View>
              </View>

              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-3">
                {[lead.brand, lead.model, lead.color].filter(Boolean).join(' • ') || 'General inquiry'}
              </Text>
              <View className="mt-2">
                <Text className="text-xs px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 self-start">
                  Score {intelligence?.lead?.leadScore ?? lead.leadScore ?? 0}
                </Text>
              </View>
              {!!lead.preferredPaymentMethod && (
                <Text className="text-sm text-violet-700 dark:text-violet-300 mt-1">
                  Preferred Payment: {lead.preferredPaymentMethod}
                  {!!lead.preferredPaymentBank ? ` (${lead.preferredPaymentBank})` : ''}
                </Text>
              )}
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                Lead ID #{lead.id} • Updated {new Date(lead.updatedAt).toLocaleString()}
              </Text>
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

              {!!intelligence?.snapshots?.[0]?.reasonCodes?.length && (
                <View className="mt-3">
                  <Text className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Top Reasons</Text>
                  {intelligence.snapshots[0].reasonCodes.slice(0, 4).map(code => (
                    <Text key={code} className="text-[11px] text-gray-500 dark:text-gray-400">
                      • {code}
                    </Text>
                  ))}
                </View>
              )}

              {!!intelligence?.latestRecommendation && intelligence.latestRecommendation.status === 'OPEN' && (
                <View className="flex-row mt-3">
                  <Pressable
                    onPress={() => actRecommendation('CREATE_TASK')}
                    disabled={actingRecommendationId === intelligence.latestRecommendation?.id}
                    className="flex-1 bg-violet-600 rounded-lg py-2 mr-2"
                  >
                    <Text className="text-center text-white text-xs font-semibold">
                      {actingRecommendationId === intelligence.latestRecommendation?.id ? 'Working...' : 'Create Task'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => actRecommendation('DISMISS')}
                    disabled={actingRecommendationId === intelligence.latestRecommendation?.id}
                    className="flex-1 bg-gray-200 dark:bg-gray-800 rounded-lg py-2"
                  >
                    <Text className="text-center text-gray-800 dark:text-gray-200 text-xs font-semibold">Dismiss</Text>
                  </Pressable>
                </View>
              )}
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Update Status</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                <View className="flex-row">
                  {statuses.map(s => (
                    <Pressable
                      key={s}
                      onPress={() => setStatus(s)}
                      className={`mr-2 px-3 py-2 rounded-lg ${status === s ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
                    >
                      <Text
                        className={`${status === s ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
                      >
                        {s}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              <View className="flex-row">
                <Pressable onPress={updateStatus} className="flex-1 bg-violet-600 rounded-lg py-3 mr-2">
                  <Text className="text-center text-white font-semibold">Save Status</Text>
                </Pressable>
                <Pressable onPress={deleteLead} className="bg-rose-600 rounded-lg py-3 px-4">
                  <Text className="text-center text-white font-semibold">Delete</Text>
                </Pressable>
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
              <Pressable onPress={schedule} className="bg-emerald-600 rounded-lg py-3">
                <Text className="text-center text-white font-semibold">Schedule</Text>
              </Pressable>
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
          </>
        )}
      </ScrollView>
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
