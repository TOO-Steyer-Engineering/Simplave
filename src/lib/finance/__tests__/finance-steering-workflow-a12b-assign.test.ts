import { describe, expect, it } from "vitest";
import { financeSteeringWorkflowCanDelegateAssignment } from "../finance-steering-workflow";

describe("financeSteeringWorkflowCanDelegateAssignment (A12b)", () => {
  it("allows self-assign always", () => {
    expect(
      financeSteeringWorkflowCanDelegateAssignment({
        assigneeUserId: "a1",
        actorUserId: "a1",
        ownerUserId: "o1",
        actorHasFinanceManage: false,
        actorHasFinanceWrite: false,
        existingAssigneeUserId: null,
      })
    ).toBe(true);
  });

  it("allows owner to assign another user", () => {
    expect(
      financeSteeringWorkflowCanDelegateAssignment({
        assigneeUserId: "u2",
        actorUserId: "o1",
        ownerUserId: "o1",
        actorHasFinanceManage: false,
        actorHasFinanceWrite: false,
        existingAssigneeUserId: null,
      })
    ).toBe(true);
  });

  it("forbids non-owner without manage/write delegation to assign others", () => {
    expect(
      financeSteeringWorkflowCanDelegateAssignment({
        assigneeUserId: "u2",
        actorUserId: "stranger",
        ownerUserId: "o1",
        actorHasFinanceManage: false,
        actorHasFinanceWrite: false,
        existingAssigneeUserId: null,
      })
    ).toBe(false);
  });

  it("allows finance.manage to assign on behalf of owner", () => {
    expect(
      financeSteeringWorkflowCanDelegateAssignment({
        assigneeUserId: "u2",
        actorUserId: "mgr",
        ownerUserId: "o1",
        actorHasFinanceManage: true,
        actorHasFinanceWrite: false,
        existingAssigneeUserId: "u1",
      })
    ).toBe(true);
  });

  it("allows current assignee with finance.write to reassign", () => {
    expect(
      financeSteeringWorkflowCanDelegateAssignment({
        assigneeUserId: "u3",
        actorUserId: "u2",
        ownerUserId: "o1",
        actorHasFinanceManage: false,
        actorHasFinanceWrite: true,
        existingAssigneeUserId: "u2",
      })
    ).toBe(true);
  });

  it("forbids finance.write holder who is not current assignee from reassigning away from assignee", () => {
    expect(
      financeSteeringWorkflowCanDelegateAssignment({
        assigneeUserId: "u3",
        actorUserId: "w1",
        ownerUserId: "o1",
        actorHasFinanceManage: false,
        actorHasFinanceWrite: true,
        existingAssigneeUserId: "u2",
      })
    ).toBe(false);
  });
});
