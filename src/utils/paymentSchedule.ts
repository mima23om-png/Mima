import { InvoiceStage, Order, OrderSpecification, PaymentPlanType } from '../types';

export type ResolvedOrderCategory = 'baked_goods' | 'custom_cake' | 'joint';

export interface OrderPaymentBreakdown {
  category: ResolvedOrderCategory;
  isBakedGoodsOnly: boolean;
  isCustomCakeOnly: boolean;
  isJointOrder: boolean;
  isSpecIssued: boolean;
  planType: PaymentPlanType;
  isSplitPayment: boolean;
  initialPercent: number;
  finalPercent: number;
  totalOrderAmount: number;
  bakedGoodsSubtotal: number;
  customCakeSubtotal: number;
  rushFee: number;
  deliveryFee: number;
  /** Non-split upfront component for Joint orders (Baked goods + fees) */
  upfrontFixedComponent: number;
  /** 60% (or 50% legacy) of custom cake portion */
  customCakeInitialShare: number;
  /** First payment amount: 100% if full; 60% cake (+ 100% baked goods + fees if joint) */
  initialPaymentAmount: number;
  /** Remaining balance: 0 if full; 40% (or 50% legacy) of custom cake cost ONLY */
  finalBalanceAmount: number;
  initialPaid: boolean;
  initialPaidAt?: string;
  finalInvoiceIssued: boolean;
  finalInvoiceIssuedAt?: string;
  finalPaid: boolean;
  finalPaidAt?: string;
  amountPaid: number;
  outstandingBalance: number;
  isFullyPaid: boolean;
  isAwaitingFinalInvoice: boolean;
}

export const resolveOrderCategory = (order: Order): ResolvedOrderCategory => {
  if (order.orderCategory === 'joint') return 'joint';
  if (order.orderCategory === 'custom_cake') return 'custom_cake';
  if (order.orderCategory === 'baked_goods') {
    const hasCustom = (order.items || []).some((i) => i.type === 'custom_cake');
    const hasBaked = (order.items || []).some((i) => i.type !== 'custom_cake');
    if (hasCustom && hasBaked) return 'joint';
    if (hasCustom) return 'custom_cake';
    return 'baked_goods';
  }
  const hasCustom = (order.items || []).some((i) => i.type === 'custom_cake');
  const hasBaked = (order.items || []).some((i) => i.type !== 'custom_cake');
  if (hasCustom && hasBaked) return 'joint';
  if (hasCustom) return 'custom_cake';
  return 'baked_goods';
};

export const getOrderPaymentBreakdown = (
  order: Order,
  specOverride?: OrderSpecification
): OrderPaymentBreakdown => {
  const category = resolveOrderCategory(order);
  const isBakedGoodsOnly = category === 'baked_goods';
  const isCustomCakeOnly = category === 'custom_cake';
  const isJointOrder = category === 'joint';

  const isCustomOrJoint = !isBakedGoodsOnly;
  const activeSpec = specOverride || order.specification;
  const isSpecIssued = !isCustomOrJoint || Boolean(order.specificationGenerated && activeSpec);

  const rawPlan = isBakedGoodsOnly
    ? 'full_100'
    : activeSpec?.selectedPaymentPlan || order.paymentSchedule?.planType || 'full_100';

  const planType: PaymentPlanType =
    rawPlan === 'split_60_40'
      ? 'split_60_40'
      : rawPlan === 'split_50_50'
      ? 'split_50_50'
      : 'full_100';

  const isSplitPayment = !isBakedGoodsOnly && (planType === 'split_60_40' || planType === 'split_50_50');
  const initialPercent = planType === 'split_50_50' ? 50 : planType === 'split_60_40' ? 60 : 100;
  const finalPercent = isSplitPayment ? 100 - initialPercent : 0;

  const bakedGoodsSubtotal = (order.items || [])
    .filter((i) => i.type !== 'custom_cake')
    .reduce((sum, i) => sum + (i.unitPrice || 0) * (i.quantity || 1), 0);

  const rushFee = order.rushFee || 0;
  const deliveryFee = order.deliveryFee || 0;

  const specOrSub = activeSpec
    ? activeSpec.totalAmount
    : isSpecIssued
    ? order.subtotal || 0
    : isJointOrder
    ? bakedGoodsSubtotal
    : 0;

  const totalOrderAmount = !isSpecIssued
    ? isJointOrder
      ? bakedGoodsSubtotal + rushFee + deliveryFee
      : 0
    : Math.max(order.total || 0, specOrSub + rushFee + deliveryFee);

  const upfrontFixedComponent = isJointOrder
    ? Math.min(totalOrderAmount, bakedGoodsSubtotal + rushFee + deliveryFee)
    : 0;

  // For Custom Cake only orders, the entire order total (including cake craft & fees) is splittable;
  // For Joint orders, baked goods are 100% upfront & NEVER included in the remaining split balance.
  const customCakeSubtotal = isBakedGoodsOnly
    ? 0
    : isJointOrder
    ? Math.max(0, totalOrderAmount - upfrontFixedComponent)
    : Math.max(0, totalOrderAmount - rushFee - deliveryFee);

  const splittableCakeAmount = isJointOrder ? customCakeSubtotal : totalOrderAmount;
  const customCakeInitialShare = isSplitPayment
    ? Math.round(splittableCakeAmount * (initialPercent / 100))
    : splittableCakeAmount;

  const initialPaymentAmount = !isSpecIssued && isCustomCakeOnly
    ? 0
    : isSplitPayment
    ? upfrontFixedComponent + customCakeInitialShare
    : totalOrderAmount;

  const finalBalanceAmount = isSplitPayment
    ? Math.max(0, totalOrderAmount - initialPaymentAmount)
    : 0;

  const sched = order.paymentSchedule;
  const statusIndicatesConfirmed =
    order.status === 'payment_confirmed' ||
    order.status === 'in_production' ||
    order.status === 'completed';

  const initialPaid = Boolean(
    sched?.initialPaid ||
      statusIndicatesConfirmed ||
      Boolean(order.paymentConfirmedAt)
  );

  const finalInvoiceIssued = Boolean(sched?.finalInvoiceIssued || sched?.finalPaid);

  const finalPaid = isSplitPayment
    ? Boolean(
        sched?.finalPaid ||
          order.status === 'completed' ||
          (sched?.initialPaid && sched?.balanceDue === 0 && finalBalanceAmount === 0)
      )
    : initialPaid;

  const amountPaid = !isSpecIssued && isCustomCakeOnly
    ? 0
    : finalPaid
    ? totalOrderAmount
    : initialPaid
    ? initialPaymentAmount
    : 0;

  const outstandingBalance = Math.max(0, totalOrderAmount - amountPaid);

  const isFullyPaid = isSpecIssued && (isSplitPayment ? finalPaid : initialPaid) && outstandingBalance === 0;

  const isAwaitingFinalInvoice =
    !isBakedGoodsOnly &&
    isSpecIssued &&
    isSplitPayment &&
    initialPaid &&
    !finalPaid &&
    finalBalanceAmount > 0 &&
    order.status !== 'cancelled';

  return {
    category,
    isBakedGoodsOnly,
    isCustomCakeOnly,
    isJointOrder,
    isSpecIssued,
    planType,
    isSplitPayment,
    initialPercent,
    finalPercent,
    totalOrderAmount,
    bakedGoodsSubtotal,
    customCakeSubtotal,
    rushFee,
    deliveryFee,
    upfrontFixedComponent,
    customCakeInitialShare,
    initialPaymentAmount,
    finalBalanceAmount,
    initialPaid,
    initialPaidAt: sched?.initialPaidAt || order.paymentConfirmedAt,
    finalInvoiceIssued,
    finalInvoiceIssuedAt: sched?.finalInvoiceIssuedAt,
    finalPaid,
    finalPaidAt: sched?.finalPaidAt,
    amountPaid,
    outstandingBalance,
    isFullyPaid,
    isAwaitingFinalInvoice
  };
};

export const resolveInvoiceStage = (
  breakdown: OrderPaymentBreakdown,
  overrideStage?: 'auto' | InvoiceStage
): InvoiceStage => {
  if (!breakdown.isSplitPayment) return 'full';
  if (overrideStage && overrideStage !== 'auto' && overrideStage !== 'full') {
    return overrideStage;
  }
  if (breakdown.finalInvoiceIssued || breakdown.finalPaid || breakdown.initialPaid) {
    return 'final';
  }
  return 'initial';
};
