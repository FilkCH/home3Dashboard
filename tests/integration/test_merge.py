"""Own edits of the dashboard survive an update."""

from custom_components.wohnung_3d.merge import merge

A = {"type": "a", "size": 1, "color": "red"}
B = {"type": "b"}
C = {"type": "c"}


def run(base, mine, new):
    conflicts = []
    return merge(base, mine, new, conflicts), conflicts


def test_unchanged_dashboard_becomes_the_new_one():
    assert run([A, B], [A, B], [C]) == ([C], [])


def test_changes_in_different_options_are_combined():
    mine = {**A, "size": 5}
    new = {"type": "a", "size": 1, "shape": "round"}
    assert run([A], [mine], [new]) == ([{"type": "a", "size": 5, "shape": "round"}], [])


def test_same_option_changed_by_both_keeps_mine():
    result = run({"x": [A]}, {"x": [{**A, "size": 5}]}, {"x": [{**A, "size": 2}]})
    assert result == ({"x": [{**A, "size": 5}]}, ["/x/1/size"])


def test_own_cards_stay_next_to_added_and_removed_ones():
    own = {"type": "own"}
    assert run([A], [A, own], [A, B]) == ([A, own, B], [])
    assert run([A, B], [A, own, B], [A]) == ([A, own], [])


def test_other_card_at_the_same_position_is_not_mixed_up():
    own = {"type": "own"}
    assert run([A], [own, A], [{**A, "size": 2}]) == ([own, A], ["/1"])


def test_repeating_and_reverting():
    own = {"type": "own"}
    base, new = [A], [{**A, "size": 2}, B]
    merged, _ = run(base, [A, own], new)
    assert run(base, merged, new)[0] == merged
    assert run(new, merged, base) == ([A, own], [])
