"""End-to-end Python, NumPy, and JAX tests for `cinco_paus`."""

from __future__ import annotations

import time

import jax
import jax.numpy as jnp
import numpy as np
import pytest

import cinco_paus
from cinco_paus import (
    ACTION_COUNT,
    BOARD_CHANNELS,
    EFFECT_COUNT,
    GLOBAL_DIM,
    WAND_SLOT_DIM,
    SingleEnv,
    VecEnv,
)
from cinco_paus.jax_env import BufferedVecEnv


def _sample_legal(rng: np.random.Generator, mask: np.ndarray) -> np.ndarray:
    """Uniformly sample one legal action per env from a boolean mask `(N, 24)`."""
    probs = mask.astype(np.float64)
    probs /= probs.sum(axis=1, keepdims=True)
    cdf = np.cumsum(probs, axis=1)
    u = rng.random((mask.shape[0], 1))
    return (u < cdf).argmax(axis=1).astype(np.int32)


@pytest.mark.parametrize("obs_mode", ["omniscient", "realistic", "belief"])
def test_vec_env_shapes_determinism_and_modes(obs_mode: str) -> None:
    n = 64
    env1 = VecEnv(num_envs=n, seed=7, obs_mode=obs_mode)
    env2 = VecEnv(num_envs=n, seed=7, obs_mode=obs_mode)
    b1, w1, g1, m1 = env1.reset(seed=7)
    b2, w2, g2, m2 = env2.reset(seed=7)

    assert b1.shape == (n, 5, 5, BOARD_CHANNELS) and b1.dtype == np.float32
    assert w1.shape == (n, 5, 5, WAND_SLOT_DIM) and w1.dtype == np.float32
    assert g1.shape == (n, GLOBAL_DIM) and g1.dtype == np.float32
    assert m1.shape == (n, ACTION_COUNT) and m1.dtype == np.bool_
    assert np.array_equal(b1, b2)
    assert np.array_equal(w1, w2)
    assert np.array_equal(g1, g2)
    assert np.array_equal(m1, m2)
    assert np.all(m1.any(axis=1))

    if obs_mode == "belief":
        # Every slot's 50-way distribution must sum to 1.0.
        sums = w1[..., :EFFECT_COUNT].sum(axis=-1)
        assert np.allclose(sums, 1.0, atol=1e-4)
    elif obs_mode == "realistic":
        # Fresh game has 0 revealed slots -> all hidden slot vectors are 0.
        assert np.all(w1[..., :EFFECT_COUNT] == 0.0)
        assert np.all(w1[..., EFFECT_COUNT] == 0.0)
    else:
        # Omniscient has exact one-hot even when revealed flag is 0.
        assert np.allclose(w1[..., :EFFECT_COUNT].sum(axis=-1), 1.0)
        assert np.all(w1[..., EFFECT_COUNT] == 0.0)

    rng = np.random.default_rng(123)
    dones_seen = 0
    for _ in range(80):
        acts = _sample_legal(rng, m1)
        b1, w1, g1, m1, r1, d1, t1, info1 = env1.step(acts)
        b2, w2, g2, m2, r2, d2, t2, info2 = env2.step(acts)
        assert np.array_equal(b1, b2)
        assert np.array_equal(w1, w2)
        assert np.array_equal(g1, g2)
        assert np.array_equal(m1, m2)
        assert np.array_equal(r1, r2)
        assert np.array_equal(d1, d2)
        assert np.array_equal(t1, t2)
        assert np.array_equal(info1["episode_score"], info2["episode_score"])
        assert np.all(np.isfinite(b1))
        assert np.all(np.isfinite(w1))
        assert np.all(np.isfinite(g1))
        assert np.all(m1.any(axis=1))
        dones_seen += int(d1.sum())

    assert dones_seen > 0


def test_buffered_step_into_matches_vec_env_and_asymmetric_observe() -> None:
    n = 32
    ref = VecEnv(num_envs=n, seed=99, obs_mode="belief")
    buf = BufferedVecEnv(num_envs=n, seed=99, obs_mode="belief")
    b0, w0, g0, m0 = ref.reset(seed=99)
    batch = buf.reset(seed=99)
    assert np.array_equal(b0, batch.board)
    assert np.array_equal(w0, batch.wands)
    assert np.array_equal(g0, batch.globals)
    assert np.array_equal(m0, batch.action_mask)

    rng = np.random.default_rng(999)
    for _ in range(40):
        acts = _sample_legal(rng, batch.action_mask)
        rb, rw, rg, rm, rr, rd, rt, rinfo = ref.step(acts)
        batch = buf.step(acts)
        assert np.array_equal(rb, batch.board)
        assert np.array_equal(rw, batch.wands)
        assert np.array_equal(rg, batch.globals)
        assert np.array_equal(rm, batch.action_mask)
        assert np.array_equal(rr, batch.reward)
        assert np.array_equal(rd, batch.done)
        assert np.array_equal(rt, batch.truncated)
        assert np.array_equal(rinfo["episode_score"], batch.episode_score)

    # Asymmetric actor-critic: observe omniscient state alongside belief state.
    _, w_omni, _, _ = buf.observe("omniscient")
    _, w_real, _, _ = buf.observe("realistic")
    assert np.allclose(w_omni[..., :EFFECT_COUNT].sum(axis=-1), 1.0)
    # Revealed flags must match across all views.
    assert np.array_equal(w_omni[..., EFFECT_COUNT], batch.wands[..., EFFECT_COUNT])
    assert np.array_equal(w_real[..., EFFECT_COUNT], batch.wands[..., EFFECT_COUNT])


def test_single_env_trace_ascii_and_beliefs() -> None:
    env = SingleEnv(seed=42, obs_mode="belief")
    ascii_board = env.render_ascii()
    assert "Zone 1/5" in ascii_board
    assert "@" in ascii_board

    legal = env.legal_actions()
    assert len(legal) > 0
    cast_actions = [a for a in legal if a >= 4]
    assert len(cast_actions) > 0

    events, executed = env.step_trace(cast_actions[0])
    assert executed
    assert any(ev["type"] == "wand_cast" for ev in events)

    beliefs = env.slot_beliefs()
    assert beliefs.shape == (5, 5, EFFECT_COUNT)
    assert np.allclose(beliefs.sum(axis=-1), 1.0, atol=1e-4)

    summary = env.summary()
    assert summary["zone"] == 0
    assert len(summary["wands"]) == 5
    # Verify true effects always have positive posterior support!
    for w_idx, w in enumerate(summary["wands"]):
        for s_idx, (eff_id, _rev) in enumerate(w["slots"]):
            assert beliefs[w_idx, s_idx, eff_id] > 0.0


def test_jax_jit_rollout_and_gradient_smoke() -> None:
    """End-to-end JAX JIT policy forward pass, masked sampling, and gradient step."""
    n = 128
    env = BufferedVecEnv(num_envs=n, seed=2026, obs_mode="belief")
    batch = env.reset(seed=2026)

    in_dim = 5 * 5 * BOARD_CHANNELS + 5 * 5 * WAND_SLOT_DIM + GLOBAL_DIM
    hidden = 64
    key = jax.random.key(0)
    k1, k2, k3 = jax.random.split(key, 3)
    params = {
        "w1": jax.random.normal(k1, (in_dim, hidden)) * 0.02,
        "b1": jnp.zeros((hidden,)),
        "w2": jax.random.normal(k2, (hidden, ACTION_COUNT)) * 0.02,
        "b2": jnp.zeros((ACTION_COUNT,)),
    }

    def forward_logits(p: dict[str, jax.Array], board: jax.Array, wands: jax.Array, glob: jax.Array) -> jax.Array:
        x = jnp.concatenate(
            [
                board.reshape((board.shape[0], -1)),
                wands.reshape((wands.shape[0], -1)),
                glob,
            ],
            axis=-1,
        )
        h = jax.nn.relu(x @ p["w1"] + p["b1"])
        return h @ p["w2"] + p["b2"]

    @jax.jit
    def policy_step(
        p: dict[str, jax.Array],
        board: jax.Array,
        wands: jax.Array,
        glob: jax.Array,
        mask: jax.Array,
        rng_key: jax.Array,
    ) -> tuple[jax.Array, jax.Array]:
        logits = forward_logits(p, board, wands, glob)
        masked_logits = jnp.where(mask, logits, -1e9)
        rng_key, sub = jax.random.split(rng_key)
        actions = jax.random.categorical(sub, masked_logits, axis=-1).astype(jnp.int32)
        return actions, rng_key

    # Collect a short JAX rollout and check gradients!
    total_reward = 0.0
    rng_key = k3
    last_obs = None
    last_acts = None
    for _ in range(32):
        b_j = jnp.asarray(batch.board)
        w_j = jnp.asarray(batch.wands)
        g_j = jnp.asarray(batch.globals)
        m_j = jnp.asarray(batch.action_mask)
        acts_j, rng_key = policy_step(params, b_j, w_j, g_j, m_j, rng_key)
        acts_np = np.asarray(acts_j)
        # Verify every sampled action is strictly legal!
        assert np.all(batch.action_mask[np.arange(n), acts_np])
        last_obs = (b_j, w_j, g_j, m_j)
        last_acts = acts_j
        batch = env.step(acts_np)
        total_reward += float(batch.reward.sum())

    assert last_obs is not None and last_acts is not None

    def loss_fn(p: dict[str, jax.Array]) -> jax.Array:
        b_j, w_j, g_j, m_j = last_obs
        logits = jnp.where(m_j, forward_logits(p, b_j, w_j, g_j), -1e9)
        log_probs = jax.nn.log_softmax(logits, axis=-1)
        chosen = log_probs[jnp.arange(n), last_acts]
        return -jnp.mean(chosen)

    loss, grads = jax.value_and_grad(loss_fn)(params)
    assert jnp.isfinite(loss)
    for g in grads.values():
        assert jnp.all(jnp.isfinite(g))
    assert len(cinco_paus.ACTION_NAMES) == ACTION_COUNT
    assert total_reward >= 0.0
    _ = time.perf_counter()
