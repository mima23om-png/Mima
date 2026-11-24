import { Order } from '../types';

const escapeCsvCell = (value: unknown): string => {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const exportOrdersToCsv = (orders: Order[], filenamePrefix = 'mima-orders'): boolean => {
  if (!orders.length) return false;

  const headers = [
    'Order Number',
    'Created At',
    'Customer Name',
    'Customer Phone',
    'Customer Email',
    'Social Handle',
    'Order Category',
    'Event Type',
    'Fulfillment Method',
    'Scheduled Date',
    'Delivery Window',
    'Custom Time',
    'Delivery Address',
    'Status',
    '24h Express Rush',
    'Items Summary',
    'Subtotal (NGN)',
    'Delivery Fee (NGN)',
    'Rush Fee (NGN)',
    'Total (NGN)',
    'Payment Confirmed At'
  ];

  const rows = orders.map((ord) => {
    const itemsSummary = (ord.items || [])
      .map((item) => `${item.quantity}x ${item.name} (₦${item.unitPrice.toLocaleString()})`)
      .join(' | ');

    const effectiveTotal = Math.max(
      ord.total || 0,
      (ord.specification?.totalAmount || ord.subtotal || 0) +
        (ord.rushFee || 0) +
        (ord.deliveryFee || 0)
    );

    return [
      ord.orderNumber,
      ord.createdAt,
      ord.customerName,
      ord.customerPhone,
      ord.customerEmail || '',
      ord.customerSocial || '',
      ord.orderCategory || (ord.items.some((i) => i.type === 'custom_cake') ? 'custom_cake' : 'baked_goods'),
      ord.eventType || '',
      ord.fulfillmentMethod,
      ord.scheduledDate,
      ord.deliveryWindow,
      ord.customTime || '',
      ord.deliveryAddress || '',
      ord.status,
      ord.isPriorityRush || ord.isExpress24h ? 'Yes' : 'No',
      itemsSummary,
      ord.subtotal || 0,
      ord.deliveryFee || 0,
      ord.rushFee || 0,
      effectiveTotal,
      ord.paymentConfirmedAt || ''
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Prepend UTF-8 BOM so spreadsheet apps render ₦ and accented characters cleanly
  const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const dateStamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};
