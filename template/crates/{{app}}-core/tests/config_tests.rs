#![allow(clippy::unwrap_used)]

use kronos_config::{ConfigError, load_str};

use {{app}}_core::Config;

fn example(name: &str) -> String {
    std::fs::read_to_string(
        std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../examples")
            .join(name),
    )
    .unwrap()
}

#[test]
fn examples_are_valid() {
    load_str::<Config>(&example("{{app}}.dev.yaml")).unwrap();
    let prod = example("{{app}}.yaml").replace(
        "auth:\n",
        "auth:\n  session:\n    secret: \"0123456789abcdef0123456789abcdef\"\n",
    );
    load_str::<Config>(&prod).unwrap();
}

#[test]
fn greeting_needs_placeholder() {
    match load_str::<Config>("auth: { dev: { enabled: true } }\ngreeting: { template: hi }\n") {
        Err(ConfigError::Invalid(errs)) => {
            assert!(
                errs.iter().any(|e| e.starts_with("greeting.template")),
                "{errs:?}"
            );
        }
        other => panic!("expected validation errors, got {other:?}"),
    }
}

#[test]
fn unknown_keys_are_rejected() {
    assert!(matches!(
        load_str::<Config>("greting: {}\n"),
        Err(ConfigError::Parse(_))
    ));
}
