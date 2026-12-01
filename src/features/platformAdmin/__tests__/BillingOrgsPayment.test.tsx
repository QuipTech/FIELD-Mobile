import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { billingOrg } from '../api';
import { BillingOrgs } from '../BillingOrgs';

// The session modules load Amplify, which can't run in Jest.
jest.mock('aws-amplify/auth', () => ({ fetchAuthSession: jest.fn() }));
jest.mock('aws-amplify/utils', () => ({ Hub: { listen: () => () => undefined } }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** A `GET /admin/billing/organisations` row after migrations 0131/0132. */
const ROW = {
  organisation: { id: 'o1', name: 'Acme' },
  plan: { planCode: 'ASSET_PRO', term: 'monthly', committedQty: null, status: 'active' },
  billingAccount: { suspendedAt: null, stripeCustomerId: 'cus_1', accountName: 'Acme Pty Ltd' },
  overdueInvoiceCount: 1,
  firstOverdueDueOn: '2026-10-15',
  paymentType: 'account',
  accountStatus: 'approved',
  freePeriod: { freeUntil: '2027-03-01', freePercent: 100, active: true },
};

it('shows how each organisation pays, its free period and oldest overdue date, read-only', async () => {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <BillingOrgs orgs={[billingOrg.parse(ROW)]} />
    </SafeAreaProvider>,
  );
  expect(screen.getByText('Free period')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Acme/ }));
  expect(screen.getByText('30-day account')).toBeTruthy();
  expect(screen.getByText('Approved')).toBeTruthy();
  expect(screen.getByText('Free until 1 Mar 2027')).toBeTruthy();
  expect(screen.getByText('15 Oct 2026')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Approve|Mark as paid/ })).toBeNull();
});

it('flags a pending application', async () => {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <BillingOrgs
        orgs={[billingOrg.parse({ ...ROW, accountStatus: 'pending', freePeriod: null })]}
      />
    </SafeAreaProvider>,
  );
  expect(screen.getByText('Application pending')).toBeTruthy();
});
