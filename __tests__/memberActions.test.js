import {
  interestAction,
  memberActionState,
  shortlistAction,
} from '../src/components/home/memberActions';

test("state comes from the API's fields", () => {
  expect(
    memberActionState({
      interest_status: 0,
      interest_id: 7,
      is_shortlisted: true,
    }),
  ).toEqual({ interestStatus: '0', interestId: 7, shortlisted: true });
  expect(memberActionState({ is_shortlisted: 'Yes' }).shortlisted).toBe(true);
  // Search results carry none: not acted on.
  expect(memberActionState({ id: 1 })).toEqual({
    interestStatus: null,
    interestId: null,
    shortlisted: false,
  });
  expect(memberActionState(null).interestStatus).toBeNull();
});

test("this session's changes win, including setting back to none", () => {
  const member = { interest_status: '0', interest_id: 7, is_shortlisted: true };
  expect(
    memberActionState(member, {
      interestStatus: null,
      interestId: null,
      shortlisted: false,
    }),
  ).toEqual({ interestStatus: null, interestId: null, shortlisted: false });
  expect(memberActionState(member, { shortlisted: false })).toEqual({
    interestStatus: '0',
    interestId: 7,
    shortlisted: false,
  });
});

test('interest button by status', () => {
  expect(interestAction(null)).toEqual({
    label: 'Send Interest',
    action: 'send',
  });
  expect(interestAction('0')).toEqual({
    label: 'Cancel Interest',
    action: 'cancel',
  });
  expect(interestAction(1)).toEqual({ label: 'Accepted', action: null });
  expect(interestAction('2')).toEqual({
    label: 'Interest Rejected',
    action: null,
  });
  expect(interestAction('9')).toEqual({
    label: 'Interest Sent',
    action: null,
  });
});

test('shortlist button', () => {
  expect(shortlistAction(false)).toEqual({ label: 'Shortlist', action: 'add' });
  expect(shortlistAction(true)).toEqual({
    label: 'Shortlisted',
    action: 'remove',
  });
});
