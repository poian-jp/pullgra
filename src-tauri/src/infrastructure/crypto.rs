use aes_gcm::{
    Aes256Gcm, Nonce,
    aead::{Aead, KeyInit, OsRng},
};
use argon2::{Algorithm, Argon2, Params, Version};
use base64::{Engine, engine::general_purpose::STANDARD};
use zeroize::Zeroizing;

use crate::domain::{CipherBlob, KdfParams};

/// Fixed plaintext encrypted into the vault verifier.
pub const VERIFIER_PLAINTEXT: &[u8] = b"pullgra-vault-v1";

const M_COST_KIB: u32 = 19 * 1024;
const T_COST: u32 = 2;
const P_COST: u32 = 1;
const MAX_M_COST_KIB: u32 = 256 * 1024;
const MAX_T_COST: u32 = 8;
const MAX_P_COST: u32 = 4;
const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 12;

#[derive(Debug)]
pub enum CryptoError {
    Kdf,
    Encrypt,
    Decrypt,
}

pub fn new_kdf_params() -> Result<KdfParams, CryptoError> {
    let salt = random_bytes::<SALT_LEN>();
    Ok(KdfParams {
        algorithm: "argon2id".to_string(),
        salt_b64: STANDARD.encode(salt),
        m_cost_kib: M_COST_KIB,
        t_cost: T_COST,
        p_cost: P_COST,
    })
}

pub fn derive_key(password: &str, kdf: &KdfParams) -> Result<Zeroizing<[u8; 32]>, CryptoError> {
    if kdf.algorithm != "argon2id"
        || kdf.m_cost_kib < 8
        || kdf.m_cost_kib > MAX_M_COST_KIB
        || kdf.t_cost == 0
        || kdf.t_cost > MAX_T_COST
        || kdf.p_cost == 0
        || kdf.p_cost > MAX_P_COST
    {
        return Err(CryptoError::Kdf);
    }

    let salt = STANDARD
        .decode(&kdf.salt_b64)
        .map_err(|_| CryptoError::Kdf)?;
    if salt.len() < 8 {
        return Err(CryptoError::Kdf);
    }

    let params = Params::new(kdf.m_cost_kib, kdf.t_cost, kdf.p_cost, Some(32))
        .map_err(|_| CryptoError::Kdf)?;
    let argon = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let mut key = Zeroizing::new([0u8; 32]);
    argon
        .hash_password_into(password.as_bytes(), &salt, key.as_mut())
        .map_err(|_| CryptoError::Kdf)?;
    Ok(key)
}

pub fn encrypt(key: &[u8; 32], plaintext: &[u8]) -> Result<CipherBlob, CryptoError> {
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|_| CryptoError::Encrypt)?;
    let nonce_bytes = random_bytes::<NONCE_LEN>();
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ciphertext = cipher
        .encrypt(nonce, plaintext)
        .map_err(|_| CryptoError::Encrypt)?;
    Ok(CipherBlob {
        nonce_b64: STANDARD.encode(nonce_bytes),
        ciphertext_b64: STANDARD.encode(ciphertext),
    })
}

pub fn decrypt(key: &[u8; 32], blob: &CipherBlob) -> Result<Zeroizing<Vec<u8>>, CryptoError> {
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|_| CryptoError::Decrypt)?;
    let nonce_bytes = STANDARD
        .decode(&blob.nonce_b64)
        .map_err(|_| CryptoError::Decrypt)?;
    let ciphertext = STANDARD
        .decode(&blob.ciphertext_b64)
        .map_err(|_| CryptoError::Decrypt)?;
    if nonce_bytes.len() != NONCE_LEN {
        return Err(CryptoError::Decrypt);
    }
    let nonce = Nonce::from_slice(&nonce_bytes);
    let plaintext = cipher
        .decrypt(nonce, ciphertext.as_ref())
        .map_err(|_| CryptoError::Decrypt)?;
    Ok(Zeroizing::new(plaintext))
}

fn random_bytes<const N: usize>() -> [u8; N] {
    use aes_gcm::aead::rand_core::RngCore;

    let mut bytes = [0u8; N];
    let mut rng = OsRng;
    rng.fill_bytes(&mut bytes);
    bytes
}

#[cfg(test)]
pub(crate) fn fast_kdf_params() -> Result<KdfParams, CryptoError> {
    let mut params = new_kdf_params()?;
    params.m_cost_kib = 32;
    params.t_cost = 1;
    params.p_cost = 1;
    Ok(params)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_and_wrong_password_and_tamper() {
        let kdf = fast_kdf_params().unwrap();
        let key = derive_key("password123", &kdf).unwrap();
        let blob = encrypt(&key, b"ghp_super_secret_token_value").unwrap();
        let plain = decrypt(&key, &blob).unwrap();
        assert_eq!(&plain[..], b"ghp_super_secret_token_value");

        let other = derive_key("password456", &kdf).unwrap();
        assert!(decrypt(&other, &blob).is_err());

        let mut raw = STANDARD.decode(&blob.ciphertext_b64).unwrap();
        raw[0] ^= 0xff;
        let tampered = CipherBlob {
            nonce_b64: blob.nonce_b64,
            ciphertext_b64: STANDARD.encode(raw),
        };
        assert!(decrypt(&key, &tampered).is_err());
    }

    #[test]
    fn production_params_roundtrip() {
        let kdf = new_kdf_params().unwrap();
        assert_eq!(kdf.m_cost_kib, 19 * 1024);
        let key = derive_key("password123", &kdf).unwrap();
        let blob = encrypt(&key, b"token").unwrap();
        assert_eq!(&decrypt(&key, &blob).unwrap()[..], b"token");
    }
}
