# Not implemented yet

These inputs are accepted for compatibility but have no effect yet:

- Tag mode: `trigger_phrase`, `assignee_trigger`, `label_trigger`, `track_progress`, `use_sticky_comment`, `classify_inline_comments`, `include_fix_links`, `branch_prefix`, `branch_name_template`
- Trust checks: `allowed_non_write_users`, `allow_fork_prs`, `restrict_untrusted_prs`
- `plugins`, `plugin_marketplaces`, `additional_permissions`, workload identity federation (`anthropic_federation_rule_id` and related inputs)
- Built-in GitHub MCP servers (bring your own with `--mcp-config` in `claude_args`)
