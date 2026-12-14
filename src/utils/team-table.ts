import { shuffleItems } from './random';

export interface TableSeat {
  member: string | null;
  teamIndex: number;
}

/** The first two teams play; teammates sit in alternating seats, clockwise. */
export function drawTableSeats(teams: string[][], random: () => number = Math.random): TableSeat[] {
  if (!teams[0]?.length || !teams[1]?.length) return [];

  const openingTeams = teams.slice(0, 2).map((team) => shuffleItems(team, random));
  const size = Math.max(...openingTeams.map((team) => team.length));
  const seats = Array.from({ length: size * 2 }, (_, index) => ({
    member: openingTeams[index % 2]?.[Math.floor(index / 2)] ?? null,
    teamIndex: index % 2,
  }));
  const offset = Math.floor(random() * seats.length);
  return [...seats.slice(offset), ...seats.slice(0, offset)];
}

export function getStarterCandidates(
  teams: string[][],
  teamSize: number,
  initialTeamsOnly = true,
): string[] {
  if (initialTeamsOnly) return teams.slice(0, 2).flat();

  const fullTeams = teams.filter((team) => team.length === teamSize);
  if (fullTeams.length) return fullTeams.flat();

  const maxSize = Math.max(0, ...teams.map((team) => team.length));
  return teams.filter((team) => team.length === maxSize).flat();
}
