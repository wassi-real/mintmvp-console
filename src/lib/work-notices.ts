// Shown before a person submits, so they know what Mint will store and who sees it.
// Keep these in step with what the server actually does.

export const WORK_NOTICES = {
	create:
		'Mint saves this on the project as “Waiting for approval” and lists it under Needs you. Agents can read it and cannot start until you approve. Creating it yourself does not send an email.',
	editIdea:
		'Saving updates this item before anyone has approved it. It stays under Needs you. No email is sent.',
	editApproved:
		'This plan is already approved. Saving makes a new plan version, releases any claim, and puts it back under Needs you until you approve it again.',
	approve:
		'Approving writes your name and the time on this item. Any agent can then claim it, and it moves to Moving without you. No email is sent.',
	decide:
		'Your decision is stored on this item. Approve creates a separate work item. Later and Reject stay on its history. Anyone in the project sees the result on the work page.',
	accept:
		'Accepting writes your name on this item. It can then be released with a version. The result stays on this page. No email is sent.',
	check:
		'The build and what happened are stored on this item’s history. A failure clears the claim and sets the next action to the fix. A pass waits for you to accept, and owners and developers get an in-app notification.',
	scope:
		'The proposal is stored on this item and shows under Needs you. Approving it later creates a separate work item. Owners and developers get an in-app notification.',
	handoff:
		'The claim ends. The note and the next action stay on this item, and the next person sees them on this page. This does not send an email.',
	release:
		'The version is stored on this item and the state becomes Released. Anyone in the project can open that record here. No email is sent.',
	reopen:
		'This opens a new item that follows this one and waits for approval. The link between them stays on both pages. Owners and developers get an in-app notification.',
	note:
		'The note is added to this item’s history. If you hold the claim, it is renewed for 4 hours. No email is sent.',
	drop:
		'The item leaves Today and the open work list. Its history stays on this page. Agents no longer see it as open. No email is sent.',
	stale:
		'Nobody has claimed this. Opening it shows the plan and the next action. Claiming is something an agent does.'
} as const;
