// Deliberately failing test to prove the CI gate blocks the image and deploy steps (Phase 0 exit check).
it('gate proof: this test must fail', () => {
  expect(1 + 1).toBe(3);
});
