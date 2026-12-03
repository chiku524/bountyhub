-- One vote per person per refund request. Voter rewards are paid per vote row, so a duplicate
-- (double-submitted) vote would otherwise be paid twice.
CREATE UNIQUE INDEX IF NOT EXISTS `refund_request_votes_request_voter_idx` ON `refund_request_votes` (`refund_request_id`, `voter_id`);
