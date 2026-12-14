"""Vydexio media engine.

The engine is a stateless NDJSON JSON-RPC sidecar. It never decides product
policy; it reports facts and refusal reasons, and Rust maps them to the UI.
"""

ENGINE_VERSION = "0.1.0"
PROTOCOL_VERSION = 1
