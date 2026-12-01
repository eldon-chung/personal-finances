// Synthetic UOB downloads, laid out like the scrambled copies of Eldon's; every value is made up.

export const FOOTER = `


                 Copyright © 2026 Test Bank Limited.
                 Reg No. 123456789Z. All Rights Reserved.                                            Page 1 of 2`;

export const CARD_HEAD = `Account Statement Details
Account Number          : 4111222233334444
Account Type            : UOB TEST CARD
Statement Period        : 01 Sep 2026 To 30 Nov 2026
Statement Balance       : 123.45 SGD

TRANSACTION POSTING             TRANSACTION DESCRIPTION                 FOREIGN    TRANSACTION AMOUNT        TRANSACTION
DATE        DATE                                                        CURRENCY        AMOUNT CURRENCY   AMOUNT (SGD)
                                                                        TYPE          (FOREIGN) TYPE`;

export const CARD = `${CARD_HEAD}
29 November                     KOPI CORNER Singapore SG                                      SGD                    4.20
2026
28 November                     SOMEWHERE FAR AWAY - BRANCH NAME                              SGD                    9.90
2026                            SG
27 November     28 November     TEST GROCER PTE LTD Singapore SG                              SGD                   56.70
2026            2026            Ref No: 12345678901234567890123
26 November     27 November     LONG NAME BOOKS (DIGITAL                                      SGD                   18.00
2026            2026            SG
                                Ref No: 12345678901234567890124
25 November     26 November     PAYMT THRU E-BANK/HOMEB/CYBERB                                SGD                 -500.00
2026            2026            (EP05)
24 November     25 November     WEBSHOP.COM WEBSHOP.COM US              USD               15.00 SGD                   20.10
2026            2026            Ref No: 12345678901234567890125
23 November     24 November     SPLIT ACROSS PAGES Singapore SG                               SGD                    3.00
2026            2026${FOOTER}
\f${CARD_HEAD}
                                Ref No: 12345678901234567890128
03 Oct 2026       04 Oct 2026      TEST REFUND STORE Singapore SG                                SGD                  -12.00
                                   Ref No: 12345678901234567890126
02 Oct 2026       03 Oct 2026      NOODLE HOUSE Singapore SG                                     SGD                    7.50
                                   Ref No: 12345678901234567890127
31 Aug 2026       01 September     MONTH END MART Singapore SG                                   SGD                    2.00
                  2026             Ref No: 12345678901234567890129${FOOTER}
`;

export const BANK_HEAD = `Account Statement Details
Account Number          : 1234567890
Account Type            : Test Account
Statement Period        : 01 Oct 2026 To 30 Nov 2026

TRANSACTION         TRANSACTION DESCRIPTION                       WITHDRAWAL     DEPOSIT         AVAILABLE
DATE                                                                                              BALANCE
`;

export const BANK = `${BANK_HEAD}
28 November 2026    PAYNOW-FAST OTHR                                     40.00        0.00       2,460.00 SGD
                    REF123ABC
                    SOME SHOP PTE LTD

27 November 2026    Bill Payment Card payment mBK-UOB                 1,000.00        0.00       2,500.00 SGD
                    Card 4111222233334444

25 November 2026    Inward CR - GIRO 12345678 SALA                        0.00    3,500.00       3,500.00 SGD
                    Salary Payment Test Employer
${FOOTER}
\f${BANK_HEAD}
31 October 2026     Interest Credit                                       0.00        0.00           0.00 SGD
${FOOTER}
`;
