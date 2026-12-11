// Lane indexes are bounded by the number of concurrent branches, far below u16::MAX.
#![allow(clippy::cast_possible_truncation)]

use crate::git::log::Commit;
use serde::Serialize;
use ts_rs::TS;

pub const PALETTE_SIZE: u16 = 8;

/// A line from this row toward the next row (or, in `merges_in`, into this row's node).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../src/bindings/")]
pub struct Edge {
    pub from_lane: u16,
    pub to_lane: u16,
    pub color: u16,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../src/bindings/")]
pub struct GraphRow {
    pub lane: u16,
    pub color: u16,
    pub is_merge: bool,
    /// Lines entering this node in the top half from other lanes that also waited for it.
    pub merges_in: Vec<Edge>,
    /// Lines leaving this row toward the next row (bottom half).
    pub edges: Vec<Edge>,
}

/// Lane occupancy carried across pages: each slot holds the hash it expects next and its color.
#[derive(Debug, Default, Clone)]
pub struct LaneState {
    lanes: Vec<Option<(String, u16)>>,
    next_color: u16,
}

impl LaneState {
    fn alloc_color(&mut self) -> u16 {
        let c = self.next_color;
        self.next_color = (self.next_color + 1) % PALETTE_SIZE;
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

    let (lane, color) = if let Some(&i) = waiting.first() {
        (i, st.lanes[i].as_ref().unwrap().1)
    } else {
        let i = st.free_slot();
        (i, st.alloc_color())
    };

    let merges_in: Vec<Edge> = waiting
        .iter()
        .skip(1)
        .map(|&j| {
            let col = st.lanes[j].as_ref().unwrap().1;
            st.lanes[j] = None;
            Edge {
                from_lane: j as u16,
                to_lane: lane as u16,
                color: col,
            }
        })
        .collect();

    st.lanes[lane] = commit.parents.first().map(|p| (p.clone(), color));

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
            let col = st.alloc_color();
            st.lanes[k] = Some((p.clone(), col));
            fresh.push(k);
            k
        };
        let col = st.lanes[k].as_ref().unwrap().1;
        edges.push(Edge {
            from_lane: lane as u16,
            to_lane: k as u16,
            color: col,
        });
    }
    for (j, s) in st.lanes.iter().enumerate() {
        if let Some((_, col)) = s
            && !fresh.contains(&j)
        {
            edges.push(Edge {
                from_lane: j as u16,
                to_lane: j as u16,
                color: *col,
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
}
