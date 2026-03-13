import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import type { Lead } from '@/types/crm/lead.types';
import type { CustomerJourney, InventoryReservation, InventoryWaitlist, Quote } from '@/types/ops.types';

import { FormModal } from '@/components/common/FormModal';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import customerJourneysService from '@/services/customerJourneys.service';
import inventoryWorkflowService from '@/services/inventoryWorkflow.service';
import quotesService from '@/services/quotes.service';

type Props = {
  lead: Lead;
};

const defaultValidUntil = () => new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
const defaultReservedUntil = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

export function LeadWorkflowPanel({ lead }: Props) {
  const { accessToken } = useAuth();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [reservations, setReservations] = useState<InventoryReservation[]>([]);
  const [waitlists, setWaitlists] = useState<InventoryWaitlist[]>([]);
  const [journeys, setJourneys] = useState<CustomerJourney[]>([]);
  const [quoteModal, setQuoteModal] = useState(false);
  const [reservationModal, setReservationModal] = useState(false);
  const [waitlistModal, setWaitlistModal] = useState(false);
  const [unitPrice, setUnitPrice] = useState(String(lead.budgetMax || lead.budgetMin || ''));
  const [discountAmount, setDiscountAmount] = useState('0');
  const [validUntil, setValidUntil] = useState(defaultValidUntil());
  const [paymentMethod, setPaymentMethod] = useState(lead.preferredPaymentMethod || '');
  const [notes, setNotes] = useState('');
  const [reservedUntil, setReservedUntil] = useState(defaultReservedUntil());
  const [reservationNote, setReservationNote] = useState('');
  const [waitlistNote, setWaitlistNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    if (!accessToken || !lead.id) return;
    try {
      const [quotesRes, reservationsRes, waitlistsRes, journeysRes] = await Promise.all([
        quotesService.list<any>({ leadId: lead.id }, { accessToken }),
        inventoryWorkflowService.listReservations<any>({ leadId: lead.id }, { accessToken }),
        inventoryWorkflowService.listWaitlists<any>({ leadId: lead.id }, { accessToken }),
        customerJourneysService.list<any>({ customerId: lead.customerId }, { accessToken }),
      ]);
      setQuotes((quotesRes.data?.data?.quotes || []) as Quote[]);
      setReservations((reservationsRes.data?.data?.reservations || []) as InventoryReservation[]);
      setWaitlists((waitlistsRes.data?.data?.waitlists || []) as InventoryWaitlist[]);
      setJourneys((journeysRes.data?.data?.journeys || []) as CustomerJourney[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load lead workflows' });
    }
  };

  useEffect(() => {
    load();
  }, [accessToken, lead.id]);

  const createQuote = async () => {
    if (!accessToken) return;
    setBusy('quote');
    try {
      await quotesService.create(
        {
          customerId: lead.customerId,
          leadId: lead.id,
          inventoryType: lead.inventoryType,
          inventoryId: lead.inventoryId,
          phoneVariantId: lead.phoneVariantId,
          title: `${lead.brand || 'Lead'} ${lead.model || ''}`.trim(),
          unitPrice: Number(unitPrice || 0),
          quantity: 1,
          discountAmount: Number(discountAmount || 0),
          paymentMethod: paymentMethod || undefined,
          validUntil,
          notes,
        },
        { accessToken },
      );
      notifySuccess('Quote created');
      setQuoteModal(false);
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to create quote' });
    } finally {
      setBusy(null);
    }
  };

  const createReservation = async () => {
    if (!accessToken || !lead.inventoryType || !lead.inventoryId) {
      notifyError('Lead must be linked to inventory before reserving it');
      return;
    }
    setBusy('reservation');
    try {
      await inventoryWorkflowService.createReservation(
        {
          customerId: lead.customerId,
          leadId: lead.id,
          inventoryType: lead.inventoryType,
          inventoryId: lead.inventoryId,
          phoneVariantId: lead.phoneVariantId,
          reservedUntil,
          note: reservationNote || undefined,
        },
        { accessToken },
      );
      notifySuccess('Reservation created');
      setReservationModal(false);
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to reserve inventory' });
    } finally {
      setBusy(null);
    }
  };

  const createWaitlist = async () => {
    if (!accessToken) return;
    setBusy('waitlist');
    try {
      await inventoryWorkflowService.createWaitlist(
        {
          customerId: lead.customerId,
          leadId: lead.id,
          inventoryType: lead.inventoryType,
          brand: lead.brand,
          model: lead.model,
          budgetMin: lead.budgetMin,
          budgetMax: lead.budgetMax,
          note: waitlistNote || undefined,
        },
        { accessToken },
      );
      notifySuccess('Waitlist entry created');
      setWaitlistModal(false);
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to create waitlist' });
    } finally {
      setBusy(null);
    }
  };

  const updateQuoteStatus = async (quoteId: number, status: string) => {
    if (!accessToken) return;
    setBusy(`quote-${quoteId}`);
    try {
      await quotesService.updateStatus(quoteId, { status }, { accessToken });
      notifySuccess(`Quote marked ${status.toLowerCase()}`);
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to update quote' });
    } finally {
      setBusy(null);
    }
  };

  const completeJourney = async (journeyId: number) => {
    if (!accessToken) return;
    setBusy(`journey-${journeyId}`);
    try {
      await customerJourneysService.complete(journeyId, { accessToken });
      notifySuccess('Journey completed');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to complete journey' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
      <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Lead Workflows</Text>
      <View className="flex-row mb-3">
        <View className="flex-1 mr-2">
          <Button title="Create Quote" variant="primary" size="small" onPress={() => setQuoteModal(true)} />
        </View>
        <View className="flex-1">
          <Button title="Reserve Item" variant="secondary" size="small" onPress={() => setReservationModal(true)} />
        </View>
      </View>
      <Button title="Add Waitlist Entry" variant="outline" size="small" onPress={() => setWaitlistModal(true)} />

      <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mt-4 mb-2">Quotes</Text>
      {quotes.length ? quotes.map(quote => (
        <View key={quote.id} className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 mb-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-gray-900 dark:text-white">{quote.quoteNumber}</Text>
            <Text className="text-[10px] px-2 py-1 rounded-full bg-indigo-100 text-indigo-700">{quote.status}</Text>
          </View>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Total ₹{quote.totalAmount.toLocaleString('en-IN')} {quote.paymentLink ? `• ${quote.paymentLink}` : ''}
          </Text>
          <View className="flex-row mt-2">
            {['SENT', 'VIEWED', 'ACCEPTED', 'CONVERTED'].map(status => (
              <View key={status} className="mr-2 mb-2">
                <Button
                  title={busy === `quote-${quote.id}` ? 'Updating...' : status}
                  variant="outline"
                  size="extra-small"
                  onPress={() => updateQuoteStatus(quote.id, status)}
                  disabled={busy === `quote-${quote.id}`}
                />
              </View>
            ))}
          </View>
        </View>
      )) : <Text className="text-xs text-gray-500 dark:text-gray-400">No quotes yet.</Text>}

      <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mt-4 mb-2">Reservations</Text>
      {reservations.length ? reservations.map(reservation => (
        <View key={reservation.id} className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 mb-2">
          <Text className="text-xs font-semibold text-gray-900 dark:text-white">{reservation.inventoryType.replaceAll('_', ' ')}</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Reserved until {new Date(reservation.reservedUntil).toLocaleString()} • {reservation.status}
          </Text>
        </View>
      )) : <Text className="text-xs text-gray-500 dark:text-gray-400">No reservations yet.</Text>}

      <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mt-4 mb-2">Waitlist</Text>
      {waitlists.length ? waitlists.map(waitlist => (
        <View key={waitlist.id} className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 mb-2">
          <Text className="text-xs font-semibold text-gray-900 dark:text-white">{waitlist.brand || 'Inventory'} {waitlist.model || ''}</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">{waitlist.status}</Text>
        </View>
      )) : <Text className="text-xs text-gray-500 dark:text-gray-400">No waitlist entries yet.</Text>}

      <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mt-4 mb-2">Post-Sale Journeys</Text>
      {journeys.length ? journeys.map(journey => (
        <View key={journey.id} className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 mb-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-gray-900 dark:text-white">{journey.journeyType.replaceAll('_', ' ')}</Text>
            <Button
              title={busy === `journey-${journey.id}` ? '...' : journey.status === 'COMPLETED' ? 'Done' : 'Complete'}
              variant="outline"
              size="extra-small"
              onPress={() => completeJourney(journey.id)}
              disabled={journey.status === 'COMPLETED' || busy === `journey-${journey.id}`}
            />
          </View>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {journey.scheduledFor ? new Date(journey.scheduledFor).toLocaleString() : 'No schedule'} • {journey.status}
          </Text>
        </View>
      )) : <Text className="text-xs text-gray-500 dark:text-gray-400">No journeys yet.</Text>}

      <FormModal visible={quoteModal} title="Create Quote" onClose={() => setQuoteModal(false)}>
        <TextInput value={unitPrice} onChangeText={setUnitPrice} placeholder="Unit Price" keyboardType="numeric" placeholderTextColor="#9CA3AF" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700" />
        <TextInput value={discountAmount} onChangeText={setDiscountAmount} placeholder="Discount Amount" keyboardType="numeric" placeholderTextColor="#9CA3AF" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700" />
        <TextInput value={paymentMethod} onChangeText={setPaymentMethod} placeholder="Payment Method" placeholderTextColor="#9CA3AF" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700" />
        <TextInput value={validUntil} onChangeText={setValidUntil} placeholder="Valid Until ISO" placeholderTextColor="#9CA3AF" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700" />
        <TextInput value={notes} onChangeText={setNotes} placeholder="Notes" placeholderTextColor="#9CA3AF" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700" />
        <Button title={busy === 'quote' ? 'Creating...' : 'Create Quote'} variant="primary" size="small" onPress={createQuote} loading={busy === 'quote'} />
      </FormModal>

      <FormModal visible={reservationModal} title="Reserve Inventory" onClose={() => setReservationModal(false)}>
        <TextInput value={reservedUntil} onChangeText={setReservedUntil} placeholder="Reserved Until ISO" placeholderTextColor="#9CA3AF" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700" />
        <TextInput value={reservationNote} onChangeText={setReservationNote} placeholder="Reservation note" placeholderTextColor="#9CA3AF" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700" />
        <Button title={busy === 'reservation' ? 'Creating...' : 'Create Reservation'} variant="primary" size="small" onPress={createReservation} loading={busy === 'reservation'} />
      </FormModal>

      <FormModal visible={waitlistModal} title="Add Waitlist Entry" onClose={() => setWaitlistModal(false)}>
        <TextInput value={waitlistNote} onChangeText={setWaitlistNote} placeholder="Waitlist note" placeholderTextColor="#9CA3AF" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700" />
        <Button title={busy === 'waitlist' ? 'Creating...' : 'Add Waitlist'} variant="primary" size="small" onPress={createWaitlist} loading={busy === 'waitlist'} />
      </FormModal>
    </View>
  );
}
