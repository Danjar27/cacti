// Lane indexes are bounded by the number of concurrent branches, far below u16::MAX.
#![allow(clippy::cast_possible_truncation)]

use crate::git::log::{Commit, RefKind};
use serde::Serialize;
use ts_rs::TS;

pub const PALETTE_SIZE: u16 = 8;
/// Reserved for main/master and everything below it.
const TRUNK_COLOR: u16 = 0;

/// A line from this row toward the next row (or, in `merges_in`, into this row's node).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct Edge {
    pub from_lane: u16,
    pub to_lane: u16,
    pub color: u16,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct GraphRow {
    pub lane: u16,
    pub color: u16,
    pub is_merge: bool,
    /// Lines entering this node in the top half from other lanes that also waited for it.
    pub merges_in: Vec<Edge>,
    /// Lines leaving this row toward the next row (bottom half).
    pub edges: Vec<Edge>,
}

/// The color of a line and the branch it was named after, if any label has been seen on it.
#[derive(Debug, Clone)]
struct Line {
    color: u16,
    branch: Option<String>,
}

/// Lane occupancy carried across pages: each slot holds the hash it expects next and its line.
#[derive(Debug, Default, Clone)]
pub struct LaneState {
    lanes: Vec<Option<(String, Line)>>,
    colors_used: u16,
}

impl LaneState {
    fn alloc_color(&mut self) -> u16 {
        let c = 1 + self.colors_used % (PALETTE_SIZE - 1);
        self.colors_used = self.colors_used.wrapping_add(1);
        c
    }

    fn free_slot(&mut self) -> usize {
        if let Some(i) = self.lanes.iter().position(std::option::Option::is_none) {
            i
        } else {
            self.lanes.push(None);
            self.lanes.len() - 1
        }
    }
}

/// Branch names labelling `commit`, with the remote prefix dropped: `origin/x` is `x`.
fn branch_names(commit: &Commit) -> Vec<&str> {
    commit
        .refs
        .iter()
        .filter_map(|r| match r.kind {
            RefKind::LocalBranch => Some(r.name.as_str()),
            RefKind::RemoteBranch => r.name.split_once('/').map(|(_, branch)| branch),
            RefKind::Head | RefKind::Tag => None,
        })
        .collect()
}

/// The line this commit is drawn in, given the one that led to it from above.
/// Git doesn't record a commit's branch, so this is inferred from the labels.
fn line_for(st: &mut LaneState, commit: &Commit, above: Option<Line>) -> Line {
    let names = branch_names(commit);
    // ponytail: trunk is matched by name; read origin/HEAD if repos use another default branch
    let trunk = names.iter().find(|n| matches!(**n, "main" | "master"));
    if let Some(name) = trunk {
        return Line {
            color: TRUNK_COLOR,
            branch: Some((*name).into()),
        };
    }
    let first = names.first().map(|n| (*n).to_string());
    match above {
        Some(line) if line.color == TRUNK_COLOR => line,
        Some(Line {
            color,
            branch: None,
        }) => Line {
            color,
            branch: first,
        },
        Some(line)
            if first.is_none() || names.iter().any(|n| line.branch.as_deref() == Some(n)) =>
        {
            line
        }
        _ => Line {
            color: st.alloc_color(),
            branch: first,
        },
    }
}

/// Lays out `commits` (topo order) incrementally; feeding pages in sequence equals one pass.
pub fn layout(state: &mut LaneState, commits: &[Commit]) -> Vec<GraphRow> {
    commits.iter().map(|c| layout_one(state, c)).collect()
}

fn layout_one(st: &mut LaneState, commit: &Commit) -> GraphRow {
    let waiting: Vec<usize> = st
        .lanes
        .iter()
        .enumerate()
        .filter(|(_, s)| s.as_ref().is_some_and(|(h, _)| *h == commit.hash))
        .map(|(i, _)| i)
        .collect();

    let lane = waiting.first().copied().unwrap_or_else(|| st.free_slot());
    // Shared history belongs to the trunk even when a side branch reached it first.
    let waiting_lines = || waiting.iter().filter_map(|&i| st.lanes[i].as_ref());
    let above = waiting_lines()
        .find(|(_, l)| l.color == TRUNK_COLOR)
        .or_else(|| waiting_lines().next())
        .map(|(_, l)| l.clone());
    let line = line_for(st, commit, above);
    let color = line.color;

    let merges_in: Vec<Edge> = waiting
        .iter()
        .skip(1)
        .map(|&j| {
            let col = st.lanes[j].as_ref().unwrap().1.color;
            st.lanes[j] = None;
            Edge {
                from_lane: j as u16,
                to_lane: lane as u16,
                color: col,
            }
        })
        .collect();

    st.lanes[lane] = commit.parents.first().map(|p| (p.clone(), line));

    let mut edges = Vec::new();
    let mut fresh = Vec::new();
    for p in commit.parents.iter().skip(1) {
        let existing = st
            .lanes
            .iter()
            .position(|s| s.as_ref().is_some_and(|(h, _)| h == p));
        let k = if let Some(k) = existing {
            k
        } else {
            let k = st.free_slot();
            let line = Line {
                color: st.alloc_color(),
                branch: None,
            };
            st.lanes[k] = Some((p.clone(), line));
            fresh.push(k);
            k
        };
        let col = st.lanes[k].as_ref().unwrap().1.color;
        edges.push(Edge {
            from_lane: lane as u16,
            to_lane: k as u16,
            color: col,
        });
    }
    for (j, s) in st.lanes.iter().enumerate() {
        if let Some((_, line)) = s
            && !fresh.contains(&j)
        {
            edges.push(Edge {
                from_lane: j as u16,
                to_lane: j as u16,
                color: line.color,
            });
        }
    }
    edges.sort_by_key(|e| (e.to_lane, e.from_lane));
    while matches!(st.lanes.last(), Some(None)) {
        st.lanes.pop();
    }

    GraphRow {
        lane: lane as u16,
        color,
        is_merge: commit.parents.len() > 1,
        merges_in,
        edges,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::log::RefLabel;

    fn c(hash: &str, parents: &[&str]) -> Commit {
        Commit {
            hash: hash.into(),
            parents: parents.iter().map(ToString::to_string).collect(),
            author_name: String::new(),
            author_email: String::new(),
            timestamp: 0,
            refs: vec![],
            subject: String::new(),
            is_head: false,
        }
    }

    fn e(from: u16, to: u16) -> (u16, u16) {
        (from, to)
    }

    fn edges(r: &GraphRow) -> Vec<(u16, u16)> {
        r.edges.iter().map(|x| (x.from_lane, x.to_lane)).collect()
    }

    #[test]
    fn linear_history_one_lane() {
        let rows = layout(
            &mut LaneState::default(),
            &[c("C", &["B"]), c("B", &["A"]), c("A", &[])],
        );
        assert!(rows.iter().all(|r| r.lane == 0));
        assert_eq!(edges(&rows[0]), vec![e(0, 0)]);
        assert_eq!(edges(&rows[1]), vec![e(0, 0)]);
        assert!(rows[2].edges.is_empty());
    }

    #[test]
    fn branch_and_merge() {
        let rows = layout(
            &mut LaneState::default(),
            &[
                c("M", &["P1", "P2"]),
                c("P1", &["B"]),
                c("P2", &["B"]),
                c("B", &[]),
            ],
        );
        assert_eq!(rows[0].lane, 0);
        assert!(rows[0].is_merge);
        assert_eq!(edges(&rows[0]), vec![e(0, 0), e(0, 1)]);
        assert_eq!(rows[1].lane, 0);
        assert_eq!(rows[2].lane, 1);
        assert_ne!(rows[2].color, rows[1].color);
        assert_eq!(rows[3].lane, 0);
        let mi: Vec<_> = rows[3]
            .merges_in
            .iter()
            .map(|x| (x.from_lane, x.to_lane))
            .collect();
        assert_eq!(mi, vec![e(1, 0)]);
    }

    #[test]
    fn octopus_three_parents() {
        let rows = layout(&mut LaneState::default(), &[c("M", &["P1", "P2", "P3"])]);
        assert_eq!(edges(&rows[0]), vec![e(0, 0), e(0, 1), e(0, 2)]);
    }

    #[test]
    fn paging_equals_single_pass() {
        let commits = vec![
            c("M", &["A", "X"]),
            c("X", &["Y"]),
            c("A", &["B"]),
            c("Y", &["B"]),
            c("B", &["C"]),
            c("C", &[]),
        ];
        let once = layout(&mut LaneState::default(), &commits);
        let mut st = LaneState::default();
        let mut paged = layout(&mut st, &commits[..3]);
        paged.extend(layout(&mut st, &commits[3..]));
        assert_eq!(once, paged);
    }

    #[test]
    fn colors_cycle_through_8() {
        let mut commits: Vec<Commit> = (0..9).map(|i| c(&format!("T{i}"), &["BASE"])).collect();
        commits.push(c("BASE", &[]));
        let rows = layout(&mut LaneState::default(), &commits);
        assert!(rows.iter().all(|r| r.color < 8));
        assert_eq!(rows[8].lane, 8);
    }

    fn labelled(hash: &str, parents: &[&str], kind: RefKind, name: &str) -> Commit {
        let mut commit = c(hash, parents);
        commit.refs.push(RefLabel {
            name: name.into(),
            kind,
        });
        commit
    }

    fn colors(commits: &[Commit]) -> Vec<u16> {
        layout(&mut LaneState::default(), commits)
            .iter()
            .map(|r| r.color)
            .collect()
    }

    #[test]
    fn commits_ahead_of_main_get_their_own_color() {
        let got = colors(&[
            labelled("F", &["M"], RefKind::LocalBranch, "feature/x"),
            labelled("M", &["A"], RefKind::RemoteBranch, "origin/main"),
            c("A", &[]),
        ]);
        assert_ne!(got[0], got[1]);
        assert_eq!(got[1], got[2]);
    }

    #[test]
    fn stacked_branches_differ_but_a_lagging_remote_does_not() {
        let got = colors(&[
            labelled("D", &["C"], RefKind::LocalBranch, "two"),
            labelled("C", &["B"], RefKind::RemoteBranch, "origin/two"),
            labelled("B", &["A"], RefKind::LocalBranch, "one"),
            c("A", &[]),
        ]);
        assert_eq!(got[0], got[1]);
        assert_ne!(got[1], got[2]);
        assert_eq!(got[2], got[3]);
    }

    #[test]
    fn branches_below_main_stay_main_colored() {
        let got = colors(&[
            labelled("M", &["A"], RefKind::LocalBranch, "main"),
            labelled("A", &[], RefKind::LocalBranch, "stale"),
        ]);
        assert_eq!(got[0], got[1]);
    }

    #[test]
    fn shared_history_takes_main_color_over_a_side_lane() {
        let rows = layout(
            &mut LaneState::default(),
            &[
                labelled("F", &["B"], RefKind::LocalBranch, "feature"),
                labelled("M", &["B"], RefKind::LocalBranch, "main"),
                c("B", &[]),
            ],
        );
        assert_ne!(rows[0].color, rows[1].color);
        assert_eq!(rows[2].color, rows[1].color);
    }
}
