# Base Dev Converter

Everyday Web3 conversions on one page. Nothing is sent anywhere, there is no RPC, no wallet and no build step.

- **ETH units:** wei, kwei, mwei, gwei, szabo, finney, ether, all at once
- **Numbers:** decimal ↔ hex, plus the `bytes32` form (uint256 range)
- **Text ↔ hex:** UTF-8, so non-English text works
- **Address checksum (EIP-55):** produces the checksummed form and tells you if a mixed-case address has a wrong checksum
- **Function selector and keccak256:** for example `transfer(address,uint256)` → `0xa9059cbb`

Every result has a Copy button. Results update as you type.

## Run it

Open `index.html` in a browser, or serve the folder (`npx serve .`). The page loads ethers v6 from a CDN only for its `keccak256`.

## Tests

```bash
npm install     # installs ethers, used only by the tests as the keccak reference
npm test
```

8 tests cover `converter.js`: exact unit maths, rejected inputs, hex/text round trips, the four official EIP-55 test vectors and well-known selectors.

## Notes and limits

- **Exact maths.** Everything uses BigInt. Input with more decimals than the unit allows is rejected instead of being rounded, and exponent notation (`1e18`) is not accepted.
- **Selectors need the canonical signature**, no spaces, with types only (`transfer(address,uint256)`, not `transfer(address to, uint256 amount)`).
- **Checksum:** an all-lowercase or all-uppercase address carries no checksum, so the page can only produce one, not verify it. This is EIP-55, not the chain-specific EIP-1191 variant.
- **Text ↔ hex:** input that starts with `0x` and has only hex digits is read as hex, everything else as text.
- The UI was checked in a browser with 18 scenarios; there is no automated UI test in the repo.

All results are placed on the page as plain text, never as HTML.

## License

MIT
