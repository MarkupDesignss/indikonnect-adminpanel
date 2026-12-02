import test from 'node:test';
import assert from 'node:assert/strict';
import { getRefundSummary, moneyPaise, getLegacyInvoiceNumber } from '../src/pages/orders/orderMoney.ts';
test('completed refund records deduplicated, amount computed at order level', () => {
  const record = {id:1,refund_status:'completed',total_refund_amount:'10.35',items:[{order_line_id:9}]};
  assert.deepEqual(getRefundSummary({ amount_paid:100,returns:[record,record],items:[{line_id:9,delivery_status:'refunded'}]}),{hasRefund:true,refundAmount:10.35,netAmount:89.65,missing:false});
});
test('missing or excessive refund is not silently guessed', () => {
  assert.equal(getRefundSummary({amount_paid:100,order_status:'refunded'}).refundAmount,null);
  assert.equal(getRefundSummary({amount_paid:100,returns:[{refund_status:'completed',total_refund_amount:101}]}).netAmount,null);
  assert.equal(moneyPaise('bad'),null);
  assert.equal(getLegacyInvoiceNumber({shipping_details:{delivery_notes:'invalid'}}),undefined);
});
