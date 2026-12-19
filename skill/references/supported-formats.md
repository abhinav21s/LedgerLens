# Supported formats

Standalone Bank:, Currency: and Date Format: headers are recognized. A clear date in the statement period or transactions can establish date order. If dates remain ambiguous, supply --date-format DMY or MDY.

Supply UTF-8 text, a JSON array or an object with a transactions array, labelled CSV, TSV, pipe-separated records, or fixed-width text with aligned headings. Spreadsheet, PDF and OCR text must already have been extracted. Native PDF, images, Excel, OFX, QIF and MT940 require prior conversion.

Columns include date, value date, description or narration, debit, credit, amount, type, currency, balance and reference. Use strings for precise JSON amounts and identifiers. For headerless delimited input, add column names. Supply one account per statement. Repeated column headers and page numbers are recognized. Bank headings identify institutions only. Real-world bank layout coverage depends on the columns.

Use --input-format TEXT, CSV, TSV, PIPE, FIXED or JSON to override detection. Use --date-format DMY or MDY for ambiguous dates. Supply a year. Two-digit years 70 through 99 map to 1970–1999, others to 2000–2069. Use --currency to specify INR, USD, EUR, GBP, JPY, KWD, BHD, CAD, AUD or CHF. Supply explicit currency codes for ambiguous symbols. Use --order ASC or DESC if dates alone cannot establish order. --strict returns exit code 2 when review is required. Input limit is 16 MiB for the standalone parser.
