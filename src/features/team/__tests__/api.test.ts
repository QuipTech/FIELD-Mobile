import { teamPage, toMember } from '../api';

it('reads the team list as the API sends it', () => {
  const page = teamPage.parse({
    users: [{ id: '1', email: 'a@b.co', firstName: 'Ana', lastName: 'Lee', roles: ['Owner'] }],
    total: 1,
    page: 1,
    pageSize: 100,
  });
  expect(page.users.map(toMember)).toEqual([
    {
      id: '1',
      name: 'Ana Lee',
      email: 'a@b.co',
      role: 'Owner',
      roleId: undefined,
      status: 'active',
    },
  ]);
});
