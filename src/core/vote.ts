type Side = 'left' | 'right'
type Option = 'a' | 'b'
type Setup = { label: string; prompt: string; originalFilename: string }
type Poll = { id: string; question: string; options: Record<Option, Setup> }
export type Vote = { pollId: string; voterId: string; option: Option }

// The server stores the order for this viewer. Only return a whitelist of
// fields and neutral asset URLs to the pre-vote page.
export function ballot(poll: Poll) {
  const base = '/polls/' + encodeURIComponent(poll.id) + '/image/'
  return { question: poll.question, left: base + 'left', right: base + 'right' }
}

export function castVote(pollId: string, voterId: string, side: Side, flipped: boolean, votes: readonly Vote[]): Vote {
  if (!pollId.trim() || !voterId.trim() || !['left','right'].includes(side) || typeof flipped !== 'boolean') {
    throw new Error('Invalid vote')
  }
  if (votes.some(v => v.pollId === pollId && v.voterId === voterId)) throw new Error('Already voted')
  return {pollId, voterId, option: (side === 'left') !== flipped ? 'a' : 'b'}
}

export function tally(pollId: string, votes: readonly Vote[]) {
  const counts = {a:0, b:0}
  for (const vote of votes) if (vote.pollId === pollId) counts[vote.option]++
  return {...counts, total: counts.a + counts.b, winner: counts.a === counts.b ? null : counts.a > counts.b ? 'a' : 'b'}
}
