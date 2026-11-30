// Auto-generated from Work_Flow_Process_and_Questions_updated_on_20_10_2021.ods
// All 13 workflow sheets preserved verbatim.
export interface OdsSectionItem {
  level: number;
  text: string;
}

export interface OdsSection {
  title: string;
  items: OdsSectionItem[];
}

export interface OdsFormLink {
  purpose: string;
  url: string;
}

export interface OdsWorkflowSheet {
  id: string;
  sheetIndex: number;
  sheetName: string;
  title: string;
  note: string | null;
  portalUrls: string[];
  formLinks: OdsFormLink[];
  clientDocumentsRequired: string[];
  closingDeliverables: string[];
  internalControls: string[];
  sections: OdsSection[];
  rawRowCount: number;
}

export interface OdsWorkflowBundle {
  meta: {
    source_file: string;
    sheet_count: number;
    total_rows_across_sheets: number;
  };
  sheets: OdsWorkflowSheet[];
}

export const ODS_WORKFLOW_BUNDLE: OdsWorkflowBundle = {
  "meta": {
    "source_file": "Work_Flow_Process_and_Questions_updated_on_20_10_2021.ods",
    "sheet_count": 13,
    "total_rows_across_sheets": 1200
  },
  "sheets": [
    {
      "id": "total_task_list_nc",
      "sheetIndex": 0,
      "sheetName": "Total Task List NC",
      "title": "Total Work for New Clients",
      "note": null,
      "portalUrls": [
        "https://www.incometax.gov.in",
        "https://www.gst.gov.in",
        "https://mahagst.gov.in",
        "https://www.mca.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "New Client Basic Details MS Form & ITR Checklist MS Form",
        "Permanent KYC Scans: PAN Card, Aadhaar Card, Passport, GSTN Certificate, Partnership Deed, Udyam Aadhaar",
        "GST Monthly Bills (Sales, Purchases, Expenses with GST, Debit/Credit Notes, Bank Statements)",
        "TDS Challans & Transactions / PTRC Salary Details / Annual Bank & Loan Statements"
      ],
      "closingDeliverables": [
        "Filed GST / TDS / PTRC / PTEC Acknowledgements & Paid Challans",
        "ITR-V, Audit Reports (3CA/3CB/3CD), Computation, TPL, Balance Sheet & Fee Note"
      ],
      "internalControls": [
        "Create / Reset Income Tax User ID and Password, if required",
        "If Password needs to be changed",
        "Change the Password ( mention Changed Password in Comment)",
        "Update the New password in \"Income Tax Record Sheet\".",
        "Verify the Password by Loging out and Again Loging in.",
        "Check Action required on Income Tax Portal and Communicate with Client.",
        "Check E-verification Pending on Income Tax Portal.",
        "Change Due Date of Follow up to above mention Date"
      ],
      "sections": [
        {
          "title": "Only in Case of New Client,",
          "items": [
            {
              "level": 2,
              "text": "Send a Form Link to Client (For Basic Details)"
            },
            {
              "level": 2,
              "text": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u"
            },
            {
              "level": 2,
              "text": "Send a Form Link to Client (Check list for Income Tax Return - Details to be collected)"
            },
            {
              "level": 2,
              "text": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
            }
          ]
        },
        {
          "title": "Create / Update Record ( in case of New Clients Only)",
          "items": [
            {
              "level": 2,
              "text": "Create a Index Entry in Office Index File ( For salary return clients Index number will be give after final return is completed)"
            },
            {
              "level": 2,
              "text": "Create a Folder in Client Data / Other Income Return (The Structure is available in formats Folder)"
            },
            {
              "level": 2,
              "text": "In Permanent Files, create Documents Folder. (Scan and keep Following documents)"
            },
            {
              "level": 3,
              "text": "PAN Card"
            },
            {
              "level": 3,
              "text": "Aadhaar Card"
            },
            {
              "level": 3,
              "text": "Passport"
            },
            {
              "level": 3,
              "text": "GSTN Certificate"
            },
            {
              "level": 3,
              "text": "Partnership Deed, if available"
            },
            {
              "level": 3,
              "text": "Udyog Aadhaar, etc any other Documents"
            },
            {
              "level": 2,
              "text": "Create a new file in Winman CA ERP and Enter the Basic Details. ( Save the File)"
            },
            {
              "level": 2,
              "text": "Create / Reset Income Tax User ID and Password, if required"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"Income Tax Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Loging out and Again Loging in."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Check Action required on Income Tax Portal and Communicate with Client."
            },
            {
              "level": 2,
              "text": "Check E-verification Pending on Income Tax Portal."
            }
          ]
        },
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Get Previous Year Physical / PDF / Excel files of “Reports, Computation, TPL and Balance Sheet, Bank Analysis, etc” for Physcial File or in “Income Tax Return” – Year-wise Folder of particular Client."
            },
            {
              "level": 2,
              "text": "If Above Statements are available in Physical Copies, First make/ download PDF/Excel files of “Reports, Computation, TPL and Balance Sheet, Bank Analysis, etc”."
            },
            {
              "level": 2,
              "text": "From Previous Year Trading Profit & Loss and Balance Sheet, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "From Previous Year Computation of Income, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "From Previous Year Tally / Excel file, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Create Copies of Statutory Audit Reports and Other Statements in “Income Tax Audit & Return” – Year-wise Folder of particular Client for Year Under Audit."
            }
          ]
        },
        {
          "title": "Reminder Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Send the list of requirements via Email to the Client."
            },
            {
              "level": 2,
              "text": "Communicate with Client, get Date of Submission of Detail to the Office (Write Date/Days in Comment)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Details are not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "If Details are received Partly, then Change Due date of Follow up."
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt / Partial receipt of Details."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Details on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up for Incomplete details ( Please Change Due Date of Follow up to next follow up Date)",
          "items": []
        },
        {
          "title": "Data Collection Completed Date ( Please mention Date in comment)",
          "items": []
        },
        {
          "title": "DIN KYC of Directors i.e. DIN every Year ( Due Date is 20th April)",
          "items": []
        },
        {
          "title": "DTP -3 for Company Return for Non Acceptance of Public Deposits to be Filed before 30th June.",
          "items": []
        },
        {
          "title": "Active Company form 22A for Companies every Year (Due Date is 20th April)",
          "items": []
        },
        {
          "title": "GST Returns for Month of April (Repeated Every Month)",
          "items": [
            {
              "level": 2,
              "text": "Preliminary Work"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months GSTR 1 PDF in Client folder downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months GSTR 3B PDF in Client folder downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months GSTR 9 / GSTR 9A Summary is update till Date"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months GSTR 9 / GSTR 9A Ratewise Summary is update till Date"
            },
            {
              "level": 3,
              "text": "Check whether, bank statements are updated in Tally till Date"
            },
            {
              "level": 3,
              "text": "Check whether, Tally is update till Date"
            },
            {
              "level": 2,
              "text": "Reminder Call to Client"
            },
            {
              "level": 3,
              "text": "Communicate with Client pending work and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 4,
              "text": "Sales Bills for the Month"
            },
            {
              "level": 4,
              "text": "Purchases Bills for the Month"
            },
            {
              "level": 4,
              "text": "Expenses Bills and Vouchers for the Month (where, GST is Paid)"
            },
            {
              "level": 4,
              "text": "Debit Notes for the Month"
            },
            {
              "level": 4,
              "text": "Credit Notes for the Month"
            },
            {
              "level": 4,
              "text": "Bank Statements for the Month"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Follow Up"
            },
            {
              "level": 3,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 3,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 3,
              "text": "Ask Client to Submit Data on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Data Received / To be Received"
            },
            {
              "level": 3,
              "text": "Data Entry by our Office ( in Tally / Excel) (Write in Comments)"
            },
            {
              "level": 4,
              "text": "Sales Bills for the Month"
            },
            {
              "level": 4,
              "text": "Purchases Bills for the Month"
            },
            {
              "level": 4,
              "text": "Expenses Bills and Vouchers for the Month (where, GST is Paid)"
            },
            {
              "level": 4,
              "text": "Debit Notes for the Month"
            },
            {
              "level": 4,
              "text": "Credit Notes for the Month"
            },
            {
              "level": 4,
              "text": "Bank Statements for the Month"
            },
            {
              "level": 3,
              "text": "Once Data is Ready or Ready Data is Available then, Verify the Data"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 3,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            },
            {
              "level": 2,
              "text": "Login to GSTN website"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"GST Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Logging out and Again Logging in."
            },
            {
              "level": 2,
              "text": "Filling of GSTR 1 (if GSTR 1 is to be filed Quarterly Comment and Complete the Task)"
            },
            {
              "level": 3,
              "text": "Generate JSON from Tally"
            },
            {
              "level": 3,
              "text": "Upload the generate JSON on GSTN Website"
            },
            {
              "level": 3,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 3,
              "text": "Check whether, Summary is Generated on GSTN Website."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 3,
              "text": "Submit the GSTR 1"
            },
            {
              "level": 3,
              "text": "Get OPT or DSC to File GSTR1."
            },
            {
              "level": 3,
              "text": "Download GSTR 1 in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Filling of GSTR 3B"
            },
            {
              "level": 3,
              "text": "Generate JSON from Tally"
            },
            {
              "level": 3,
              "text": "Upload the generated JSON on GSTN Website"
            },
            {
              "level": 3,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 3,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 3,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 3,
              "text": "Offset the Liability in GSTR 3B on the GSTN Website."
            },
            {
              "level": 3,
              "text": "Get OPT or DSC to File GSTR 3B."
            },
            {
              "level": 3,
              "text": "Download GSTR 3B in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Filling of CMP – 08 (GSTR 4) (CMP 08 is to be filed Quarterly for Composition Dealers Only) (Comment and Complete the Task)"
            },
            {
              "level": 3,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 3,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 3,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 3,
              "text": "Offset the Liability in CMP 08 on the GSTN Website."
            },
            {
              "level": 3,
              "text": "Get OPT or DSC to File CMP 08 ."
            },
            {
              "level": 3,
              "text": "Download CMP 08 in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Filling of GSTR 7 (GST TDS )"
            },
            {
              "level": 3,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 3,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 3,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 3,
              "text": "Offset the Liability in GSTR 7 on the GSTN Website."
            },
            {
              "level": 3,
              "text": "Get OPT or DSC to File GSTR 7."
            },
            {
              "level": 3,
              "text": "Download GSTR 7 in PDF in Clients particular folder"
            },
            {
              "level": 3,
              "text": "Download GSTR 7A’s in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Before Closing of The Return"
            },
            {
              "level": 3,
              "text": "Update Current Months GSTR 9 / GSTR 9A Summary."
            },
            {
              "level": 3,
              "text": "Update Current Months GSTR 9 / GSTR 9A Ratewise Summary till Date"
            },
            {
              "level": 3,
              "text": "Update Current Months bank statements in Tally till Date"
            },
            {
              "level": 3,
              "text": "Update Tally Data till Date"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            },
            {
              "level": 2,
              "text": "Sent Email to Client"
            },
            {
              "level": 3,
              "text": "GSTR 1 PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "GSTR 3B PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "GST Paid Challan PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "CMP 08 PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "GSTR 7 PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "GSTR 7A PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register"
            }
          ]
        },
        {
          "title": "TDS Returns for Quarter of Q1 (Repeated Every Quarter)",
          "items": [
            {
              "level": 2,
              "text": "Preliminary Work"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Quarters PRN and Unique is Entered in Winman TDS"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Quarters Scanned Copy of PRN Receipt in Client folder downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Reminder Call to Client"
            },
            {
              "level": 3,
              "text": "Communicate with Client Ask for TDS Transaction Details in Excel / Hard Copies and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Follow Up"
            },
            {
              "level": 3,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 3,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 3,
              "text": "Ask Client to Submit Data on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Data Received / To be Received and Entry in Winman TDS ( 24Q, 26Q, 27Q and 27EQ)"
            },
            {
              "level": 3,
              "text": "Data Entry by our Office ( in Tally / Excel / Winman TDS) (Write in Comments)"
            },
            {
              "level": 4,
              "text": "TDS Challans"
            },
            {
              "level": 4,
              "text": "TDS Transactions"
            },
            {
              "level": 3,
              "text": "Once Data is Ready then, Verify the Data"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 3,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            },
            {
              "level": 2,
              "text": "Filling of 24Q, 26Q, 27Q and 27EQ"
            },
            {
              "level": 3,
              "text": "Prepare E Return from Winman TDS."
            },
            {
              "level": 3,
              "text": "Upload the generated e-return on Income Tax Website or submit is to NSDL Centre."
            },
            {
              "level": 2,
              "text": "Before Closing of The Return"
            },
            {
              "level": 3,
              "text": "Update Current Quarter Winman TDS Provisional Receipt No. And Receipt No. In Winman TDS"
            },
            {
              "level": 3,
              "text": "Request for Download of Form 16A and/or Form 16"
            },
            {
              "level": 3,
              "text": "Download the Form 16A and/or Form 16"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            },
            {
              "level": 2,
              "text": "Sent Email to Client"
            },
            {
              "level": 3,
              "text": "Form 16A and/or Form 16"
            },
            {
              "level": 3,
              "text": "Copy of Form 27A"
            },
            {
              "level": 3,
              "text": "Copy of Provisional Receipts"
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register"
            }
          ]
        },
        {
          "title": "PTRC Returns Month of April {Repeated Every Month} (or If Annual Return the Due Date is 31st March)",
          "items": [
            {
              "level": 2,
              "text": "Preliminary Work"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months Acknowledgement is downloaded from “mahagst.gov.in” in Client folder."
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months PTRC Tax Paid challan is downloaded from “mahagst.gov.in” in Client folder."
            },
            {
              "level": 3,
              "text": "Check whether, Latest return Template is downloaded from “mahagst.gov.in” i.e. Form IIIB."
            },
            {
              "level": 2,
              "text": "Reminder Call to Client"
            },
            {
              "level": 3,
              "text": "Communicate with Client Ask for PTRC Transaction Details in Excel / Hard Copies and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Follow Up"
            },
            {
              "level": 3,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 3,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 3,
              "text": "Ask Client to Submit Data on specific Date (Wirte Date in Comments)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Data Received / To be Received and Entry in Template Form IIIB."
            },
            {
              "level": 3,
              "text": "Create a Copy of latest Template giving proper name and month for Financial Year. (Write in Comments)"
            },
            {
              "level": 3,
              "text": "Make payment of PTRC on mahagst.gov.in or Get a copy from the client."
            },
            {
              "level": 3,
              "text": "Fill up the Form IIIB for the Month with details and Tax paid challan Details."
            },
            {
              "level": 3,
              "text": "Once Data is Ready then, Verify the Data"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 3,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            },
            {
              "level": 2,
              "text": "Filling of Form IIIB"
            },
            {
              "level": 3,
              "text": "Prepare E Return by pressing “ Press to Validate” and a notepad file will be generated on the Desktop."
            },
            {
              "level": 3,
              "text": "Upload the generated e-return on mahagst.gov.in"
            },
            {
              "level": 2,
              "text": "Before Closing of The Return"
            },
            {
              "level": 3,
              "text": "Download the Tax Paid Chalan for the month."
            },
            {
              "level": 3,
              "text": "Download the Acknowledgement of the Return filed form mahagst.gov.in"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            },
            {
              "level": 2,
              "text": "Sent Email to Client"
            },
            {
              "level": 3,
              "text": "Tax Paid Challan."
            },
            {
              "level": 3,
              "text": "Acknowledgement of Return"
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register"
            }
          ]
        },
        {
          "title": "PTEC Returns For Financial Year (Annually Once in Advance)",
          "items": [
            {
              "level": 2,
              "text": "Go to mahagst.gov.in website and Make the Payment online."
            },
            {
              "level": 2,
              "text": "Download the Tax Paid Chalan for the month."
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register"
            },
            {
              "level": 2,
              "text": "Sent Tax paid Challan vai Email to Client"
            }
          ]
        },
        {
          "title": "Data Entry / Data processing",
          "items": [
            {
              "level": 2,
              "text": "Prepare Bank Summary in Excel for all Bank Accounts as well as Loan Accounts."
            },
            {
              "level": 2,
              "text": "Enter the Bank and Loan Summary’s in Tally"
            },
            {
              "level": 2,
              "text": "Other Data Entry in Tally:"
            },
            {
              "level": 3,
              "text": "Cash Investment i.e. LIC Premium, Mediclaim Premium, RD, PPF, etc."
            },
            {
              "level": 3,
              "text": "Addition to Fixed assets"
            },
            {
              "level": 3,
              "text": "Depreciation for the Year."
            },
            {
              "level": 3,
              "text": "Cash Adjustment entries"
            },
            {
              "level": 2,
              "text": "Clear the Suspense Account"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Debtors"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Creditors"
            },
            {
              "level": 2,
              "text": "Confirm the Bank and Loan balances"
            },
            {
              "level": 2,
              "text": "Make Provision for Expenses, Taxes and Professional Fees"
            },
            {
              "level": 2,
              "text": "Confirm the Capital account and Drawings"
            }
          ]
        },
        {
          "title": "Data Verification",
          "items": [
            {
              "level": 2,
              "text": "Opening Balance Verification"
            },
            {
              "level": 2,
              "text": "Verify Bank Statements with Summary in Excel for all Bank Accounts as well as Loan Accounts."
            },
            {
              "level": 2,
              "text": "Verify the Bank and Loan Summary’s in Tally"
            },
            {
              "level": 2,
              "text": "Other Data Verification in Tally:"
            },
            {
              "level": 3,
              "text": "Cash Investment i.e. LIC Premium, Mediclaim Premium, RD, PPF, etc."
            },
            {
              "level": 3,
              "text": "Addition to Fixed assets"
            },
            {
              "level": 3,
              "text": "Depreciation for the Year."
            },
            {
              "level": 3,
              "text": "Cash Adjustment entries"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Debtors"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Creditors"
            },
            {
              "level": 2,
              "text": "Confirm the Bank and Loan balances"
            },
            {
              "level": 2,
              "text": "Verification of Expenses, Taxes and Outstanding Expenses"
            },
            {
              "level": 2,
              "text": "Confirm the Capital account and Drawings"
            },
            {
              "level": 2,
              "text": "Assign Review and Finalisation Task to Senior"
            }
          ]
        },
        {
          "title": "Data Entry in Winman CA ERP",
          "items": [
            {
              "level": 2,
              "text": "Review the Basic data imported in Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Import the TB from Tally Directly to Winman"
            },
            {
              "level": 2,
              "text": "Enter Data in Computation Window of Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Enter Data in ITR Window of Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Arrive at Estimated Tax Payable"
            },
            {
              "level": 2,
              "text": "Assign Review and Finalisation Task to Senior"
            }
          ]
        },
        {
          "title": "Data Entry in Statutory Audit Reports and Other Statements Excel Sheet / Word Files.",
          "items": [
            {
              "level": 2,
              "text": "Prepare Format of Statutory Audit Reports, Financial Statements and other Certificates and Statements."
            },
            {
              "level": 2,
              "text": "Prepare Form MGT 14 Form downloaded from ROC website."
            },
            {
              "level": 2,
              "text": "Prepare Form AOC 4 Forms downloaded from ROC website."
            },
            {
              "level": 2,
              "text": "Assign Review and Finalisation Task to Senior"
            }
          ]
        },
        {
          "title": "Assign Review and Finalisation Task to Senior",
          "items": [
            {
              "level": 2,
              "text": "Fill up the Form 3CB or 3CA and Form 3CD in Winman."
            },
            {
              "level": 2,
              "text": "Add Various Note for Form 3CA or 3CAB and From 3CD in Winman from Excel sheet."
            },
            {
              "level": 2,
              "text": "Add ICDS Discloures in Winman"
            }
          ]
        },
        {
          "title": "Verification of the Data for its Correctness by Senior ( Approve or Comment)",
          "items": [
            {
              "level": 2,
              "text": "Review Bank and Loan Summaries prepared."
            },
            {
              "level": 2,
              "text": "Review the TPL and Balance Sheet items and reconfirm the Balances"
            },
            {
              "level": 2,
              "text": "Finalise the Accounts in Excel / Tally"
            },
            {
              "level": 2,
              "text": "Review the Winman CA ERP Data, if required make corrections."
            },
            {
              "level": 2,
              "text": "Verification of Statutory Audit Reports and Other Statements Excel Sheet / Word Files."
            },
            {
              "level": 2,
              "text": "Verification of Form MGT 14 and AOC 4 Forms."
            }
          ]
        },
        {
          "title": "Finalise the Tax payable and Intimate / Communicate to Client.",
          "items": [
            {
              "level": 2,
              "text": "Make Tax payment"
            },
            {
              "level": 2,
              "text": "Download the Tax paid Challan in particular Clients Specific Folder."
            },
            {
              "level": 2,
              "text": "Enter Challan Details in Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Obtain Client Signature on Profit and Loss and Balance Sheet alongwith Other Sheets"
            },
            {
              "level": 2,
              "text": "Scan the Copies of Profit and Loss and Balance Sheet alongwith Other Sheets"
            }
          ]
        },
        {
          "title": "Final Review and Return by Senior:",
          "items": [
            {
              "level": 2,
              "text": "Upload the Form 3CA or 3CB and Form 3CD on income tax website along with Financial Statements ( Enter Date in Comment)"
            },
            {
              "level": 2,
              "text": "Get the Form 3CA or 3CB and From 3CD approved online from Client."
            },
            {
              "level": 2,
              "text": "Upload the ITR on income tax website ( Enter Date in Comment)"
            },
            {
              "level": 2,
              "text": "E- Verification of ITR V ( Enter Date in comment)"
            },
            {
              "level": 2,
              "text": "Upload Form MGT 14 and AOC 4 Forms on ROC website ( Enter Date in comment)"
            },
            {
              "level": 2,
              "text": "Assign “Before Closing of the Return” to Assistants"
            }
          ]
        },
        {
          "title": "Before Closing of The Audit & Return",
          "items": [
            {
              "level": 2,
              "text": "Transfer “Form 3CA or 3CB and From 3CD“ Copies to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Transfer “ITR V “ Copy to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Transfer “Tax Paid Challan “ Copy to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Computation of Income “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “TPL “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Balance Sheet “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Trail Balance “ in Clients Folder in year-wise folder. ( Complete with Opening as well as Closing Balances in Detail)"
            },
            {
              "level": 2,
              "text": "Create PDF of Statutory Audit Reports, Financial Statements and Other Certificates & Statements in Clients Folder in Year-wise Folder."
            },
            {
              "level": 2,
              "text": "Create PDF of “Form MGT 14 and Form AOC 4 “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Take Print – one copy of Each of the above."
            }
          ]
        },
        {
          "title": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)",
          "items": []
        },
        {
          "title": "Make Entry to Office Register and Prepare & Print Fee Note.",
          "items": []
        },
        {
          "title": "Hand over a Copy or Sent vai Email to Client which includes Audit Reports, ITR V, Computation, TPL, Balance Sheet, Tax Paid Challan and Fee Note",
          "items": []
        }
      ],
      "rawRowCount": 287
    },
    {
      "id": "total_task_list_rc",
      "sheetIndex": 1,
      "sheetName": "Total Task List RC",
      "title": "Total Work for Regular Clients",
      "note": null,
      "portalUrls": [
        "https://www.incometax.gov.in",
        "https://www.gst.gov.in",
        "https://mahagst.gov.in",
        "https://www.mca.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "New Client Basic Details MS Form & ITR Checklist MS Form",
        "Permanent KYC Scans: PAN Card, Aadhaar Card, Passport, GSTN Certificate, Partnership Deed, Udyam Aadhaar",
        "GST Monthly Bills (Sales, Purchases, Expenses with GST, Debit/Credit Notes, Bank Statements)",
        "TDS Challans & Transactions / PTRC Salary Details / Annual Bank & Loan Statements"
      ],
      "closingDeliverables": [
        "Filed GST / TDS / PTRC / PTEC Acknowledgements & Paid Challans",
        "ITR-V, Audit Reports (3CA/3CB/3CD), Computation, TPL, Balance Sheet & Fee Note"
      ],
      "internalControls": [
        "Create / Reset Income Tax User ID and Password, if required",
        "If Password needs to be changed",
        "Change the Password ( mention Changed Password in Comment)",
        "Update the New password in \"Income Tax Record Sheet\".",
        "Verify the Password by Loging out and Again Loging in.",
        "Check Action required on Income Tax Portal and Communicate with Client.",
        "Check E-verification Pending on Income Tax Portal.",
        "Change Due Date of Follow up to above mention Date"
      ],
      "sections": [
        {
          "title": "Only For FY 2019-20,",
          "items": [
            {
              "level": 2,
              "text": "Send a Form Link to Client (For Basic Details)"
            },
            {
              "level": 2,
              "text": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u"
            },
            {
              "level": 2,
              "text": "Send a Form Link to Client (Check list for Income Tax Return - Details to be collected)"
            },
            {
              "level": 2,
              "text": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
            }
          ]
        },
        {
          "title": "Create / Update Record ( Only for FY 2019-20)",
          "items": [
            {
              "level": 2,
              "text": "Create a Index Entry in Office Index File ( For salary return clients Index number will be give after final return is completed)"
            },
            {
              "level": 2,
              "text": "Create a Folder in Client Data / Other Income Return (The Structure is available in formats Folder)"
            },
            {
              "level": 2,
              "text": "In Permanent Files, create Documents Folder. (Scan and keep Following documents)"
            },
            {
              "level": 3,
              "text": "PAN Card"
            },
            {
              "level": 3,
              "text": "Aadhaar Card"
            },
            {
              "level": 3,
              "text": "Passport"
            },
            {
              "level": 3,
              "text": "GSTN Certificate"
            },
            {
              "level": 3,
              "text": "Partnership Deed, if available"
            },
            {
              "level": 3,
              "text": "Udyog Aadhaar, etc any other Documents"
            },
            {
              "level": 2,
              "text": "Create a new file in Winman CA ERP and Enter the Basic Details. ( Save the File)"
            },
            {
              "level": 2,
              "text": "Create / Reset Income Tax User ID and Password, if required"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"Income Tax Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Loging out and Again Loging in."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Check Action required on Income Tax Portal and Communicate with Client."
            },
            {
              "level": 2,
              "text": "Check E-verification Pending on Income Tax Portal."
            }
          ]
        },
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Get Previous Year Physical / PDF / Excel files of “Reports, Computation, TPL and Balance Sheet, Bank Analysis, etc” for Physcial File or in “Income Tax Return” – Year-wise Folder of particular Client."
            },
            {
              "level": 2,
              "text": "If Above Statements are available in Physical Copies, First make/ download PDF/Excel files of “Reports, Computation, TPL and Balance Sheet, Bank Analysis, etc”."
            },
            {
              "level": 2,
              "text": "From Previous Year Trading Profit & Loss and Balance Sheet, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "From Previous Year Computation of Income, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "From Previous Year Tally / Excel file, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Create Copies of Statutory Audit Reports and Other Statements in “Income Tax Audit & Return” – Year-wise Folder of particular Client for Year Under Audit."
            }
          ]
        },
        {
          "title": "Reminder Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Send the list of requirements via Email to the Client."
            },
            {
              "level": 2,
              "text": "Communicate with Client, get Date of Submission of Detail to the Office (Write Date/Days in Comment)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Details are not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "If Details are received Partly, then Change Due date of Follow up."
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt / Partial receipt of Details."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Details on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up for Incomplete details ( Please Change Due Date of Follow up to next follow up Date)",
          "items": []
        },
        {
          "title": "Import / Create Record ( in case of regular clients)",
          "items": [
            {
              "level": 2,
              "text": "Import / Create a new file in Winman CA ERP and Enter the Basic Details. ( Save the File)"
            },
            {
              "level": 2,
              "text": "Reset Income Tax User ID and Password, if required"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"Income Tax Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Loging out and Again Loging in."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Check Action required on Income Tax Portal."
            },
            {
              "level": 2,
              "text": "Check E-verification Pending on Income Tax Portal."
            }
          ]
        },
        {
          "title": "Data Collection Completed Date ( Please mention Date in comment)",
          "items": []
        },
        {
          "title": "DIN KYC of Directors i.e. DIN every Year ( Due Date is 20th April)",
          "items": []
        },
        {
          "title": "DTP -3 for Company Return for Non Acceptance of Public Deposits to be Filed before 30th June.",
          "items": []
        },
        {
          "title": "Active Company form 22A for Companies every Year (Due Date is 20th April)",
          "items": []
        },
        {
          "title": "PTEC Returns For Financial Year (Annually Once in Advance)",
          "items": [
            {
              "level": 2,
              "text": "Go to mahagst.gov.in website and Make the Payment online."
            },
            {
              "level": 2,
              "text": "Download the Tax Paid Chalan for the month."
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register"
            },
            {
              "level": 2,
              "text": "Sent Tax paid Challan vai Email to Client"
            }
          ]
        },
        {
          "title": "GST Returns for Month of April (Repeated Every Month)",
          "items": [
            {
              "level": 2,
              "text": "Preliminary Work"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months GSTR 1 PDF in Client folder downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months GSTR 3B PDF in Client folder downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months GSTR 9 / GSTR 9A Summary is update till Date"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months GSTR 9 / GSTR 9A Ratewise Summary is update till Date"
            },
            {
              "level": 3,
              "text": "Check whether, bank statements are updated in Tally till Date"
            },
            {
              "level": 3,
              "text": "Check whether, Tally is update till Date"
            },
            {
              "level": 2,
              "text": "Reminder Call to Client"
            },
            {
              "level": 3,
              "text": "Communicate with Client pending work and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 4,
              "text": "Sales Bills for the Month"
            },
            {
              "level": 4,
              "text": "Purchases Bills for the Month"
            },
            {
              "level": 4,
              "text": "Expenses Bills and Vouchers for the Month (where, GST is Paid)"
            },
            {
              "level": 4,
              "text": "Debit Notes for the Month"
            },
            {
              "level": 4,
              "text": "Credit Notes for the Month"
            },
            {
              "level": 4,
              "text": "Bank Statements for the Month"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Follow Up"
            },
            {
              "level": 3,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 3,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 3,
              "text": "Ask Client to Submit Data on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Data Received / To be Received"
            },
            {
              "level": 3,
              "text": "Data Entry by our Office ( in Tally / Excel) (Write in Comments)"
            },
            {
              "level": 4,
              "text": "Sales Bills for the Month"
            },
            {
              "level": 4,
              "text": "Purchases Bills for the Month"
            },
            {
              "level": 4,
              "text": "Expenses Bills and Vouchers for the Month (where, GST is Paid)"
            },
            {
              "level": 4,
              "text": "Debit Notes for the Month"
            },
            {
              "level": 4,
              "text": "Credit Notes for the Month"
            },
            {
              "level": 4,
              "text": "Bank Statements for the Month"
            },
            {
              "level": 3,
              "text": "Once Data is Ready or Ready Data is Available then, Verify the Data"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 3,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            },
            {
              "level": 2,
              "text": "Login to GSTN website"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"GST Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Logging out and Again Logging in."
            },
            {
              "level": 2,
              "text": "Filling of GSTR 1 (if GSTR 1 is to be filed Quarterly Comment and Complete the Task)"
            },
            {
              "level": 3,
              "text": "Generate JSON from Tally"
            },
            {
              "level": 3,
              "text": "Upload the generate JSON on GSTN Website"
            },
            {
              "level": 3,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 3,
              "text": "Check whether, Summary is Generated on GSTN Website."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 3,
              "text": "Submit the GSTR 1"
            },
            {
              "level": 3,
              "text": "Get OPT or DSC to File GSTR1."
            },
            {
              "level": 3,
              "text": "Download GSTR 1 in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Filling of GSTR 3B"
            },
            {
              "level": 3,
              "text": "Generate JSON from Tally"
            },
            {
              "level": 3,
              "text": "Upload the generated JSON on GSTN Website"
            },
            {
              "level": 3,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 3,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 3,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 3,
              "text": "Offset the Liability in GSTR 3B on the GSTN Website."
            },
            {
              "level": 3,
              "text": "Get OPT or DSC to File GSTR 3B."
            },
            {
              "level": 3,
              "text": "Download GSTR 3B in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Filling of CMP – 08 (GSTR 4) (CMP 08 is to be filed Quarterly for Composition Dealers Only) (Comment and Complete the Task)"
            },
            {
              "level": 3,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 3,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 3,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 3,
              "text": "Offset the Liability in CMP 08 on the GSTN Website."
            },
            {
              "level": 3,
              "text": "Get OPT or DSC to File CMP 08 ."
            },
            {
              "level": 3,
              "text": "Download CMP 08 in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Filling of GSTR 7 (GST TDS )"
            },
            {
              "level": 3,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 3,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 3,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 3,
              "text": "Offset the Liability in GSTR 7 on the GSTN Website."
            },
            {
              "level": 3,
              "text": "Get OPT or DSC to File GSTR 7."
            },
            {
              "level": 3,
              "text": "Download GSTR 7 in PDF in Clients particular folder"
            },
            {
              "level": 3,
              "text": "Download GSTR 7A’s in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Before Closing of The Return"
            },
            {
              "level": 3,
              "text": "Update Current Months GSTR 9 / GSTR 9A Summary."
            },
            {
              "level": 3,
              "text": "Update Current Months GSTR 9 / GSTR 9A Ratewise Summary till Date"
            },
            {
              "level": 3,
              "text": "Update Current Months bank statements in Tally till Date"
            },
            {
              "level": 3,
              "text": "Update Tally Data till Date"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            },
            {
              "level": 2,
              "text": "Sent Email to Client"
            },
            {
              "level": 3,
              "text": "GSTR 1 PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "GSTR 3B PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "GST Paid Challan PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "CMP 08 PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "GSTR 7 PDF Downloaded from GSTN"
            },
            {
              "level": 3,
              "text": "GSTR 7A PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register"
            }
          ]
        },
        {
          "title": "TDS Returns for Quarter of Q1 (Repeated Every Quarter)",
          "items": [
            {
              "level": 2,
              "text": "Preliminary Work"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Quarters PRN and Unique is Entered in Winman TDS"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Quarters Scanned Copy of PRN Receipt in Client folder downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Reminder Call to Client"
            },
            {
              "level": 3,
              "text": "Communicate with Client Ask for TDS Transaction Details in Excel / Hard Copies and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Follow Up"
            },
            {
              "level": 3,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 3,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 3,
              "text": "Ask Client to Submit Data on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Data Received / To be Received and Entry in Winman TDS ( 24Q, 26Q, 27Q and 27EQ)"
            },
            {
              "level": 3,
              "text": "Data Entry by our Office ( in Tally / Excel / Winman TDS) (Write in Comments)"
            },
            {
              "level": 4,
              "text": "TDS Challans"
            },
            {
              "level": 4,
              "text": "TDS Transactions"
            },
            {
              "level": 3,
              "text": "Once Data is Ready then, Verify the Data"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 3,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            },
            {
              "level": 2,
              "text": "Filling of 24Q, 26Q, 27Q and 27EQ"
            },
            {
              "level": 3,
              "text": "Prepare E Return from Winman TDS."
            },
            {
              "level": 3,
              "text": "Upload the generated e-return on Income Tax Website or submit is to NSDL Centre."
            },
            {
              "level": 2,
              "text": "Before Closing of The Return"
            },
            {
              "level": 3,
              "text": "Update Current Quarter Winman TDS Provisional Receipt No. And Receipt No. In Winman TDS"
            },
            {
              "level": 3,
              "text": "Request for Download of Form 16A and/or Form 16"
            },
            {
              "level": 3,
              "text": "Download the Form 16A and/or Form 16"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            },
            {
              "level": 2,
              "text": "Sent Email to Client"
            },
            {
              "level": 3,
              "text": "Form 16A and/or Form 16"
            },
            {
              "level": 3,
              "text": "Copy of Form 27A"
            },
            {
              "level": 3,
              "text": "Copy of Provisional Receipts"
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register"
            }
          ]
        },
        {
          "title": "PTRC Returns Month of April {Repeated Every Month} (or If Annual Return the Due Date is 31st March)",
          "items": [
            {
              "level": 2,
              "text": "Preliminary Work"
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months Acknowledgement is downloaded from “mahagst.gov.in” in Client folder."
            },
            {
              "level": 3,
              "text": "Check whether, Previous Months PTRC Tax Paid challan is downloaded from “mahagst.gov.in” in Client folder."
            },
            {
              "level": 3,
              "text": "Check whether, Latest return Template is downloaded from “mahagst.gov.in” i.e. Form IIIB."
            },
            {
              "level": 2,
              "text": "Reminder Call to Client"
            },
            {
              "level": 3,
              "text": "Communicate with Client Ask for PTRC Transaction Details in Excel / Hard Copies and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Follow Up"
            },
            {
              "level": 3,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 3,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 3,
              "text": "Ask Client to Submit Data on specific Date (Wirte Date in Comments)"
            },
            {
              "level": 3,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Data Received / To be Received and Entry in Template Form IIIB."
            },
            {
              "level": 3,
              "text": "Create a Copy of latest Template giving proper name and month for Financial Year. (Write in Comments)"
            },
            {
              "level": 3,
              "text": "Make payment of PTRC on mahagst.gov.in or Get a copy from the client."
            },
            {
              "level": 3,
              "text": "Fill up the Form IIIB for the Month with details and Tax paid challan Details."
            },
            {
              "level": 3,
              "text": "Once Data is Ready then, Verify the Data"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 3,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            },
            {
              "level": 2,
              "text": "Filling of Form IIIB"
            },
            {
              "level": 3,
              "text": "Prepare E Return by pressing “ Press to Validate” and a notepad file will be generated on the Desktop."
            },
            {
              "level": 3,
              "text": "Upload the generated e-return on mahagst.gov.in"
            },
            {
              "level": 2,
              "text": "Before Closing of The Return"
            },
            {
              "level": 3,
              "text": "Download the Tax Paid Chalan for the month."
            },
            {
              "level": 3,
              "text": "Download the Acknowledgement of the Return filed form mahagst.gov.in"
            },
            {
              "level": 3,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            },
            {
              "level": 2,
              "text": "Sent Email to Client"
            },
            {
              "level": 3,
              "text": "Tax Paid Challan."
            },
            {
              "level": 3,
              "text": "Acknowledgement of Return"
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register"
            }
          ]
        },
        {
          "title": "Data Entry / Data processing",
          "items": [
            {
              "level": 2,
              "text": "Prepare Bank Summary in Excel for all Bank Accounts as well as Loan Accounts."
            },
            {
              "level": 2,
              "text": "Enter the Bank and Loan Summary’s in Tally"
            },
            {
              "level": 2,
              "text": "Other Data Entry in Tally:"
            },
            {
              "level": 3,
              "text": "Cash Investment i.e. LIC Premium, Mediclaim Premium, RD, PPF, etc."
            },
            {
              "level": 3,
              "text": "Addition to Fixed assets"
            },
            {
              "level": 3,
              "text": "Depreciation for the Year."
            },
            {
              "level": 3,
              "text": "Cash Adjustment entries"
            },
            {
              "level": 2,
              "text": "Clear the Suspense Account"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Debtors"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Creditors"
            },
            {
              "level": 2,
              "text": "Confirm the Bank and Loan balances"
            },
            {
              "level": 2,
              "text": "Make Provision for Expenses, Taxes and Professional Fees"
            },
            {
              "level": 2,
              "text": "Confirm the Capital account and Drawings"
            }
          ]
        },
        {
          "title": "Data Verification",
          "items": [
            {
              "level": 2,
              "text": "Opening Balance Verification"
            },
            {
              "level": 2,
              "text": "Verify Bank Statements with Summary in Excel for all Bank Accounts as well as Loan Accounts."
            },
            {
              "level": 2,
              "text": "Verify the Bank and Loan Summary’s in Tally"
            },
            {
              "level": 2,
              "text": "Other Data Verification in Tally:"
            },
            {
              "level": 3,
              "text": "Cash Investment i.e. LIC Premium, Mediclaim Premium, RD, PPF, etc."
            },
            {
              "level": 3,
              "text": "Addition to Fixed assets"
            },
            {
              "level": 3,
              "text": "Depreciation for the Year."
            },
            {
              "level": 3,
              "text": "Cash Adjustment entries"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Debtors"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Creditors"
            },
            {
              "level": 2,
              "text": "Confirm the Bank and Loan balances"
            },
            {
              "level": 2,
              "text": "Verification of Expenses, Taxes and Outstanding Expenses"
            },
            {
              "level": 2,
              "text": "Confirm the Capital account and Drawings"
            },
            {
              "level": 2,
              "text": "Assign Review and Finalisation Task to Senior"
            }
          ]
        },
        {
          "title": "Data Entry in Winman CA ERP",
          "items": [
            {
              "level": 2,
              "text": "Review the Basic data imported in Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Import the TB from Tally Directly to Winman"
            },
            {
              "level": 2,
              "text": "Enter Data in Computation Window of Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Enter Data in ITR Window of Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Arrive at Estimated Tax Payable"
            },
            {
              "level": 2,
              "text": "Assign Review and Finalisation Task to Senior"
            }
          ]
        },
        {
          "title": "Data Entry in Statutory Audit Reports and Other Statements Excel Sheet / Word Files.",
          "items": [
            {
              "level": 2,
              "text": "Prepare Format of Statutory Audit Reports, Financial Statements and other Certificates and Statements."
            },
            {
              "level": 2,
              "text": "Prepare Form MGT 14 Form downloaded from ROC website."
            },
            {
              "level": 2,
              "text": "Prepare Form AOC 4 Forms downloaded from ROC website."
            },
            {
              "level": 2,
              "text": "Assign Review and Finalisation Task to Senior"
            }
          ]
        },
        {
          "title": "Assign Review and Finalisation Task to Senior",
          "items": [
            {
              "level": 2,
              "text": "Fill up the Form 3CB or 3CA and Form 3CD in Winman."
            },
            {
              "level": 2,
              "text": "Add Various Note for Form 3CA or 3CAB and From 3CD in Winman from Excel sheet."
            },
            {
              "level": 2,
              "text": "Add ICDS Discloures in Winman"
            }
          ]
        },
        {
          "title": "Verification of the Data for its Correctness by Senior ( Approve or Comment)",
          "items": [
            {
              "level": 2,
              "text": "Review Bank and Loan Summaries prepared."
            },
            {
              "level": 2,
              "text": "Review the TPL and Balance Sheet items and reconfirm the Balances"
            },
            {
              "level": 2,
              "text": "Finalise the Accounts in Excel / Tally"
            },
            {
              "level": 2,
              "text": "Review the Winman CA ERP Data, if required make corrections."
            },
            {
              "level": 2,
              "text": "Verification of Statutory Audit Reports and Other Statements Excel Sheet / Word Files."
            },
            {
              "level": 2,
              "text": "Verification of Form MGT 14 and AOC 4 Forms."
            }
          ]
        },
        {
          "title": "Finalise the Tax payable and Intimate / Communicate to Client.",
          "items": [
            {
              "level": 2,
              "text": "Make Tax payment"
            },
            {
              "level": 2,
              "text": "Download the Tax paid Challan in particular Clients Specific Folder."
            },
            {
              "level": 2,
              "text": "Enter Challan Details in Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Obtain Client Signature on Profit and Loss and Balance Sheet alongwith Other Sheets"
            },
            {
              "level": 2,
              "text": "Scan the Copies of Profit and Loss and Balance Sheet alongwith Other Sheets"
            }
          ]
        },
        {
          "title": "Final Review and Return by Senior:",
          "items": [
            {
              "level": 2,
              "text": "Upload the Form 3CA or 3CB and Form 3CD on income tax website along with Financial Statements ( Enter Date in Comment)"
            },
            {
              "level": 2,
              "text": "Get the Form 3CA or 3CB and From 3CD approved online from Client."
            },
            {
              "level": 2,
              "text": "Upload the ITR on income tax website ( Enter Date in Comment)"
            },
            {
              "level": 2,
              "text": "E- Verification of ITR V ( Enter Date in comment)"
            },
            {
              "level": 2,
              "text": "Upload Form MGT 14 and AOC 4 Forms on ROC website ( Enter Date in comment)"
            },
            {
              "level": 2,
              "text": "Assign “Before Closing of the Return” to Assistants"
            }
          ]
        },
        {
          "title": "Before Closing of The Audit & Return",
          "items": [
            {
              "level": 2,
              "text": "Transfer “Form 3CA or 3CB and From 3CD“ Copies to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Transfer “ITR V “ Copy to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Transfer “Tax Paid Challan “ Copy to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Computation of Income “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “TPL “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Balance Sheet “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Trail Balance “ in Clients Folder in year-wise folder. ( Complete with Opening as well as Closing Balances in Detail)"
            },
            {
              "level": 2,
              "text": "Create PDF of Statutory Audit Reports, Financial Statements and Other Certificates & Statements in Clients Folder in Year-wise Folder."
            },
            {
              "level": 2,
              "text": "Create PDF of “Form MGT 14 and Form AOC 4 “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Take Print – one copy of Each of the above."
            }
          ]
        },
        {
          "title": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)",
          "items": []
        },
        {
          "title": "Make Entry to Office Register and Prepare & Print Fee Note.",
          "items": []
        },
        {
          "title": "Hand over a Copy or Sent vai Email to Client which includes Audit Reports, ITR V, Computation, TPL, Balance Sheet, Tax Paid Challan and Fee Note",
          "items": []
        }
      ],
      "rawRowCount": 297
    },
    {
      "id": "form_links",
      "sheetIndex": 2,
      "sheetName": "Form Links",
      "title": "Form Links",
      "note": null,
      "portalUrls": [
        "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u",
        "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
      ],
      "formLinks": [
        {
          "purpose": "Basic Details",
          "url": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u"
        },
        {
          "purpose": "Check list for Income Tax Return - Details to be collected",
          "url": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
        }
      ],
      "clientDocumentsRequired": [
        "Fill MS Form — Basic Details (Client KYC & Contact Info)",
        "Fill MS Form — Income Tax Return Checklist (Details to be collected)"
      ],
      "closingDeliverables": [],
      "internalControls": [
        "Collect Basic Details before onboarding new client into FinSync / Winman"
      ],
      "sections": [
        {
          "title": "Client Intake Form Links",
          "items": [
            {
              "level": 1,
              "text": "Basic Details: https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u"
            },
            {
              "level": 1,
              "text": "Check list for Income Tax Return - Details to be collected: https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
            }
          ]
        }
      ],
      "rawRowCount": 3
    },
    {
      "id": "gst_1_and_3b",
      "sheetIndex": 3,
      "sheetName": "GST Return (1 and 3B)",
      "title": "GSTR 1 / GSTR 3 B",
      "note": null,
      "portalUrls": [
        "https://www.gst.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "Sales Bills for the period",
        "Purchases Bills for the period",
        "Expenses Bills and Vouchers (where GST is Paid)",
        "Debit Notes for the period",
        "Credit Notes for the period",
        "Bank Statements for the period"
      ],
      "closingDeliverables": [
        "GSTR 1 PDF Downloaded from GSTN",
        "GSTR 3B PDF Downloaded from GSTN",
        "GST Paid Challan PDF Downloaded from GSTN",
        "CMP 08 PDF Downloaded from GSTN (if applicable)",
        "GSTR 7 PDF Downloaded from GSTN (if applicable)",
        "GSTR 7A PDF Downloaded from GSTN (if applicable)"
      ],
      "internalControls": [
        "Preliminary Work – Verification of Previous Month’s GST Returns",
        "Verification of User ID & Password for GSTN website",
        "If Password needs to be changed",
        "Change the Password ( mention Changed Password in Comment)",
        "Update the New password in \"Work List FY 2020 21\".",
        "Verify the Password by Logging out and Again Logging in.",
        "Update the New password in \"Work List FY 2020 21\". if Changed",
        "Change Due Date of Follow up to above mention Date"
      ],
      "sections": [
        {
          "title": "Send Whatsapp Msg to Group (by Group admin or Admins)",
          "items": []
        },
        {
          "title": "Preliminary Work – Verification of Previous Month’s GST Returns",
          "items": [
            {
              "level": 2,
              "text": "Check whether, Previous Months GSTR 1 PDF in Client folder downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Check whether, Previous Months GSTR 3B PDF in Client folder downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Check whether, Previous Months GSTR 9 / GSTR 9A Summary is update till Date"
            },
            {
              "level": 2,
              "text": "Check whether, Previous Months GSTR 9 / GSTR 9A Ratewise Summary is update till Date"
            },
            {
              "level": 2,
              "text": "Check whether, bank statements are updated in Tally till Date"
            },
            {
              "level": 2,
              "text": "Check whether, Tally is update till Date"
            }
          ]
        },
        {
          "title": "Verification of User ID & Password for GSTN website",
          "items": [
            {
              "level": 2,
              "text": "If Password needs to be changed"
            },
            {
              "level": 2,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 2,
              "text": "Update the New password in \"Work List FY 2020 21\"."
            },
            {
              "level": 2,
              "text": "Verify the Password by Logging out and Again Logging in."
            },
            {
              "level": 2,
              "text": "Update the New password in \"Work List FY 2020 21\". if Changed"
            }
          ]
        },
        {
          "title": "Send Email to Client for Data to be Received.",
          "items": [
            {
              "level": 2,
              "text": "List of Data to be Received"
            },
            {
              "level": 3,
              "text": "Sales Bills for the Month"
            },
            {
              "level": 3,
              "text": "Purchases Bills for the Month"
            },
            {
              "level": 3,
              "text": "Expenses Bills and Vouchers for the Month (where, GST is Paid)"
            },
            {
              "level": 3,
              "text": "Debit Notes for the Month"
            },
            {
              "level": 3,
              "text": "Credit Notes for the Month"
            },
            {
              "level": 3,
              "text": "Bank Statements for the Month"
            },
            {
              "level": 2,
              "text": "Once Data is Received or Ready Data is Available then, Verify the Data"
            }
          ]
        },
        {
          "title": "Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Communicate with Client pending work and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 3,
              "text": "Sales Bills for the Month"
            },
            {
              "level": 3,
              "text": "Purchases Bills for the Month"
            },
            {
              "level": 3,
              "text": "Expenses Bills and Vouchers for the Month (where, GST is Paid)"
            },
            {
              "level": 3,
              "text": "Debit Notes for the Month"
            },
            {
              "level": 3,
              "text": "Credit Notes for the Month"
            },
            {
              "level": 3,
              "text": "Bank Statements for the Month"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Next Follow Up Date (if any)",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Data on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Complete Data Entry in Tally or Excel",
          "items": [
            {
              "level": 2,
              "text": "Data to kept Ready Before filing GSTR 1"
            },
            {
              "level": 3,
              "text": "GSTR 1 Summary as per Tally in PDF"
            },
            {
              "level": 3,
              "text": "Generate GSTR 1 JSON file from Tally"
            },
            {
              "level": 3,
              "text": "Upload the generate JSON on GSTN Website"
            },
            {
              "level": 3,
              "text": "Check whether, Summary is Generated on GSTN Website."
            },
            {
              "level": 3,
              "text": "Verify the Data on GSTN for its Correctness"
            }
          ]
        },
        {
          "title": "Assign for Verification",
          "items": []
        },
        {
          "title": "Filling of GSTR 1 on GSTN Website",
          "items": [
            {
              "level": 2,
              "text": "Submit the GSTR 1"
            },
            {
              "level": 2,
              "text": "Get OPT or DSC to File GSTR1."
            }
          ]
        },
        {
          "title": "Download GSTR 1 in PDF in particular folder of the Clients",
          "items": []
        },
        {
          "title": "Prepare Reconciliation of GSTR 2B and Purchases Register",
          "items": [
            {
              "level": 2,
              "text": "Download GSTR 2A and GSTR 2B from GSTN Website"
            },
            {
              "level": 2,
              "text": "Setoff claimed should be equal to setoff avaliable in GSTR 2B"
            },
            {
              "level": 2,
              "text": "GSTR 3B Summary as per Tally in PDF"
            },
            {
              "level": 2,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 2,
              "text": "Generate Challan for GST Payment on Portal"
            }
          ]
        },
        {
          "title": "Assign for Verification",
          "items": []
        },
        {
          "title": "Filling of GSTR 3B on GSTN Website",
          "items": [
            {
              "level": 2,
              "text": "Offset the Liability in GSTR 3B on the GSTN Website."
            },
            {
              "level": 2,
              "text": "Get OPT or DSC to File GSTR 3B."
            }
          ]
        },
        {
          "title": "Download GSTR 3B in PDF in particular folder of the Clients",
          "items": []
        },
        {
          "title": "Download GST Paid Challan in PDF in particular folder of Client",
          "items": []
        },
        {
          "title": "Filling of GSTR 7 (GST TDS )",
          "items": [
            {
              "level": 2,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 2,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 2,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 2,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Offset the Liability in GSTR 7 on the GSTN Website."
            },
            {
              "level": 2,
              "text": "Get OPT or DSC to File GSTR 7."
            },
            {
              "level": 2,
              "text": "Download GSTR 7 in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Download GSTR 7A’s in PDF in Clients particular folder"
            }
          ]
        },
        {
          "title": "Final Check List on Completing Returns",
          "items": [
            {
              "level": 2,
              "text": "Download GSTR 3B in PDF in particular folder of the Clients"
            },
            {
              "level": 2,
              "text": "Download GST Paid Challan in PDF in particular folder of Client"
            },
            {
              "level": 2,
              "text": "Update Current Months GSTR 9 / GSTR 9A Summary."
            },
            {
              "level": 2,
              "text": "Update Current Months GSTR 9 / GSTR 9A Ratewise Summary till Date"
            },
            {
              "level": 2,
              "text": "Update Current Months bank statements in Excel & Tally till Date"
            },
            {
              "level": 2,
              "text": "Update Tally Data till Date"
            }
          ]
        },
        {
          "title": "Sent Email to Client",
          "items": [
            {
              "level": 2,
              "text": "GSTR 1 PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 3B PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GST Paid Challan PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "CMP 08 PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 7 PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 7A PDF Downloaded from GSTN"
            }
          ]
        },
        {
          "title": "Make Entry to Office Register i.e. \"Work List\"",
          "items": []
        }
      ],
      "rawRowCount": 89
    },
    {
      "id": "gst_cmp08_and_4",
      "sheetIndex": 4,
      "sheetName": "GST Return (CMP 08 and 4)",
      "title": "CMP 08 / GSTR 4",
      "note": null,
      "portalUrls": [
        "https://www.gst.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "Sales Bills for the period",
        "Purchases Bills for the period",
        "Expenses Bills and Vouchers (where GST is Paid)",
        "Debit Notes for the period",
        "Credit Notes for the period",
        "Bank Statements for the period"
      ],
      "closingDeliverables": [
        "CMP 08 / GSTR 4 PDF Downloaded from GSTN",
        "GST Paid Challan / DRC-03 PDF Downloaded from GSTN",
        "GSTR 7 & GSTR 7A PDFs Downloaded from GSTN (if applicable)"
      ],
      "internalControls": [
        "Verification of User ID & Password for GSTN website",
        "If Password needs to be changed",
        "Change the Password ( mention Changed Password in Comment)",
        "Update the New password in \"Work List FY 2020 21\".",
        "Verify the Password by Logging out and Again Logging in.",
        "Update the New password in \"Work List FY 2020 21\". if Changed",
        "Change Due Date of Follow up to above mention Date",
        "Next Follow Up Date (if any)"
      ],
      "sections": [
        {
          "title": "Send Whatsapp Msg to Group (by Group admin or Admins)",
          "items": []
        },
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Check whether, Previous Quarter CMP 08 PDF in Client folder downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Check whether, Previous Quarterly GSTR 4 Summary is update till Date"
            },
            {
              "level": 2,
              "text": "Check whether, bank statements are updated in Tally till Date"
            },
            {
              "level": 2,
              "text": "Check whether, Tally is update till Date"
            }
          ]
        },
        {
          "title": "Verification of User ID & Password for GSTN website",
          "items": [
            {
              "level": 2,
              "text": "If Password needs to be changed"
            },
            {
              "level": 2,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 2,
              "text": "Update the New password in \"Work List FY 2020 21\"."
            },
            {
              "level": 2,
              "text": "Verify the Password by Logging out and Again Logging in."
            },
            {
              "level": 2,
              "text": "Update the New password in \"Work List FY 2020 21\". if Changed"
            }
          ]
        },
        {
          "title": "Data to be Received from Client",
          "items": [
            {
              "level": 2,
              "text": "List of Data to be Received"
            },
            {
              "level": 3,
              "text": "Sales Bills for the Month"
            },
            {
              "level": 3,
              "text": "Purchases Bills for the Month"
            },
            {
              "level": 3,
              "text": "Expenses Bills and Vouchers for the Month (where, GST is Paid)"
            },
            {
              "level": 3,
              "text": "Debit Notes for the Month"
            },
            {
              "level": 3,
              "text": "Credit Notes for the Month"
            },
            {
              "level": 3,
              "text": "Bank Statements for the Month"
            },
            {
              "level": 2,
              "text": "Once Data is Received or Ready Data is Available then, Verify the Data"
            }
          ]
        },
        {
          "title": "Reminder Mail, Massage or Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Communicate with Client pending work and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 3,
              "text": "Sales Bills for the Month"
            },
            {
              "level": 3,
              "text": "Purchases Bills for the Month"
            },
            {
              "level": 3,
              "text": "Expenses Bills and Vouchers for the Month (where, GST is Paid)"
            },
            {
              "level": 3,
              "text": "Debit Notes for the Month"
            },
            {
              "level": 3,
              "text": "Credit Notes for the Month"
            },
            {
              "level": 3,
              "text": "Bank Statements for the Month"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Next Follow Up Date (if any)",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Data on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Date of Receipt of Data from Client.",
          "items": []
        },
        {
          "title": "Complete Data Entry in Tally or Excel",
          "items": []
        },
        {
          "title": "Assign for Verification to Senior",
          "items": []
        },
        {
          "title": "Download GSTR 2A and GSTR 2B from GSTN Website",
          "items": []
        },
        {
          "title": "Prepare Reconciliation of GSTR 2B and Purchases Register",
          "items": [
            {
              "level": 2,
              "text": "Setoff claimed should be equal to setoff avaliable in GSTR 2B"
            }
          ]
        },
        {
          "title": "Data to kept Ready Before filing CMP 08",
          "items": [
            {
              "level": 2,
              "text": "CMP 08 Summary as per Tally in PDF"
            },
            {
              "level": 2,
              "text": "Generate CMP 08 JSON file from Tally"
            }
          ]
        },
        {
          "title": "Filling of CMP 08 on GSTN Website",
          "items": [
            {
              "level": 2,
              "text": "Upload the generated JSON on GSTN Website"
            },
            {
              "level": 2,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 2,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 2,
              "text": "Download GST Paid Challan in PDF in particular folder of Client"
            },
            {
              "level": 2,
              "text": "Offset the Liability in GSTR 3B on the GSTN Website."
            },
            {
              "level": 2,
              "text": "Get OPT or DSC to File GSTR 3B."
            }
          ]
        },
        {
          "title": "Download CMP 08 in PDF in particular folder of the Clients",
          "items": []
        },
        {
          "title": "Filling of GSTR 7 (GST TDS )",
          "items": [
            {
              "level": 2,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 2,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 2,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 2,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Offset the Liability in GSTR 7 on the GSTN Website."
            },
            {
              "level": 2,
              "text": "Get OPT or DSC to File GSTR 7."
            },
            {
              "level": 2,
              "text": "Download GSTR 7 in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Download GSTR 7A’s in PDF in Clients particular folder"
            }
          ]
        },
        {
          "title": "Final Check List on Completing Returns",
          "items": [
            {
              "level": 2,
              "text": "Update Current Quarter GSTR 4 Summary."
            },
            {
              "level": 2,
              "text": "Update Current Months bank statements in Excel & Tally till Date"
            },
            {
              "level": 2,
              "text": "Update Tally Data till Date"
            }
          ]
        },
        {
          "title": "Sent Email to Client",
          "items": [
            {
              "level": 2,
              "text": "GST Paid Challan PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "CMP 08 PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 7 PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 7A PDF Downloaded from GSTN"
            }
          ]
        },
        {
          "title": "Information to Senior of completion of the Returns by Assignment of this task.",
          "items": [
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            }
          ]
        },
        {
          "title": "Make Entry to Office Register i.e. \"Work List FY 2020 21\"",
          "items": []
        },
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Check whether, Summary of CMP 08 in Client folder downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Check whether, Summary of GSTR 4 Summary is update to Date"
            }
          ]
        },
        {
          "title": "Data to kept Ready Before filing GSTR 4",
          "items": [
            {
              "level": 2,
              "text": "GSTR 4 Summary as per Tally in PDF"
            },
            {
              "level": 2,
              "text": "GSTR 4 Summary as per Excel Sheet"
            },
            {
              "level": 2,
              "text": "Generate GSTR 4 JSON file from Tally"
            }
          ]
        },
        {
          "title": "Filling of GSTR 4 on GSTN Website",
          "items": [
            {
              "level": 2,
              "text": "Upload the generated JSON on GSTN Website"
            },
            {
              "level": 2,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 2,
              "text": "Make payment of GST, if Payable. In DRC 3"
            },
            {
              "level": 2,
              "text": "Download GST Paid Challan in PDF in particular folder of Client"
            },
            {
              "level": 2,
              "text": "Offset the Liability in GSTR 4 on the GSTN Website."
            },
            {
              "level": 2,
              "text": "Get OPT or DSC to File GSTR 4."
            }
          ]
        },
        {
          "title": "Download GSTR 4 and DRC 3 in PDF in particular folder of the Clients",
          "items": []
        },
        {
          "title": "Sent Email to Client",
          "items": [
            {
              "level": 2,
              "text": "GST Paid Challan PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 4 PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "DRC 3 PDF Downloaded from GSTN"
            }
          ]
        },
        {
          "title": "Information to Senior of completion of the Returns by Assignment of this task.",
          "items": [
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            }
          ]
        },
        {
          "title": "Make Entry to Office Register i.e. \"Work List FY 2020 21\"",
          "items": []
        }
      ],
      "rawRowCount": 99
    },
    {
      "id": "gst_gstr7_and_7a",
      "sheetIndex": 5,
      "sheetName": "GST Return (GSTR 7 and 7A)",
      "title": "GSTR7/ GSTR 7A",
      "note": null,
      "portalUrls": [
        "https://www.gst.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "Purchases Bills for the Month where GST TDS is Deducted",
        "Expenses Bills and Vouchers for the Month where GST TDS is Deducted"
      ],
      "closingDeliverables": [
        "GST Paid Challan PDF Downloaded from GSTN",
        "GSTR 7 PDF Downloaded from GSTN",
        "GSTR 7A PDFs Downloaded from GSTN"
      ],
      "internalControls": [
        "Verification of User ID & Password for GSTN website",
        "If Password needs to be changed",
        "Change the Password ( mention Changed Password in Comment)",
        "Update the New password in \"Work List FY 2020 21\".",
        "Verify the Password by Logging out and Again Logging in.",
        "Update the New password in \"Work List FY 2020 21\". if Changed",
        "Change Due Date of Follow up to above mention Date",
        "Next Follow Up Date (if any)"
      ],
      "sections": [
        {
          "title": "Send Whatsapp Msg to Group (by Group admin or Admins)",
          "items": []
        },
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Check whether, Previous Months GSTR 7 PDF in Client folder downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Check whether, Previous Months GSTR 7A PDF in Client folder downloaded from GSTN"
            }
          ]
        },
        {
          "title": "Verification of User ID & Password for GSTN website",
          "items": [
            {
              "level": 2,
              "text": "If Password needs to be changed"
            },
            {
              "level": 2,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 2,
              "text": "Update the New password in \"Work List FY 2020 21\"."
            },
            {
              "level": 2,
              "text": "Verify the Password by Logging out and Again Logging in."
            },
            {
              "level": 2,
              "text": "Update the New password in \"Work List FY 2020 21\". if Changed"
            }
          ]
        },
        {
          "title": "Data to be Received from Client",
          "items": [
            {
              "level": 2,
              "text": "List of Data to be Received"
            },
            {
              "level": 3,
              "text": "Purchases Bills for the Month where GST TDS is Deducted"
            },
            {
              "level": 3,
              "text": "Expenses Bills and Vouchers for the Month where GST TDS is Deducted"
            },
            {
              "level": 2,
              "text": "Once Data is Received or Ready Data is Available then, Verify the Data"
            }
          ]
        },
        {
          "title": "Reminder Mail, Massage or Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Communicate with Client pending work and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 3,
              "text": "Purchases Bills for the Month where GST TDS is Deducted"
            },
            {
              "level": 3,
              "text": "Expenses Bills and Vouchers for the Month where GST TDS is Deducted"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Next Follow Up Date (if any)",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Data on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Date of Receipt of Data from Client.",
          "items": []
        },
        {
          "title": "Complete Data Entry in Excel",
          "items": []
        },
        {
          "title": "Assign for Verification to Senior",
          "items": []
        },
        {
          "title": "Data to kept Ready Before filing GSTR 7",
          "items": [
            {
              "level": 2,
              "text": "GSTR 7 Summary as per Excel"
            }
          ]
        },
        {
          "title": "Filling of GSTR 7 on GSTN Website",
          "items": [
            {
              "level": 2,
              "text": "Directly Entry Data on to GSTN Website / Through Winman."
            },
            {
              "level": 2,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 2,
              "text": "Make payment of GST, if Payable."
            },
            {
              "level": 2,
              "text": "Download GST Paid Chalan in PDF in Clients particular folder"
            },
            {
              "level": 2,
              "text": "Offset the Liability in GSTR 7 on the GSTN Website."
            },
            {
              "level": 2,
              "text": "Get OPT or DSC to File GSTR 7."
            }
          ]
        },
        {
          "title": "Download GSTR 7 in PDF in particular folder of the Clients",
          "items": []
        },
        {
          "title": "Download GSTR 7A’s in PDF in Clients particular folder",
          "items": []
        },
        {
          "title": "Sent Email to Client",
          "items": [
            {
              "level": 2,
              "text": "GST Paid Challan PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 7 PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 7A PDF Downloaded from GSTN"
            }
          ]
        },
        {
          "title": "Information to Senior of completion of the Returns by Assignment of this task.",
          "items": [
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            }
          ]
        },
        {
          "title": "Make Entry to Office Register i.e. \"Work List FY 2020 21\"",
          "items": []
        },
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Check whether, Summary of CMP 08 in Client folder downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "Check whether, Summary of GSTR 4 Summary is update to Date"
            }
          ]
        },
        {
          "title": "Data to kept Ready Before filing GSTR 4",
          "items": [
            {
              "level": 2,
              "text": "GSTR 4 Summary as per Tally in PDF"
            },
            {
              "level": 2,
              "text": "GSTR 4 Summary as per Excel Sheet"
            },
            {
              "level": 2,
              "text": "Generate GSTR 4 JSON file from Tally"
            }
          ]
        },
        {
          "title": "Filling of GSTR 4 on GSTN Website",
          "items": [
            {
              "level": 2,
              "text": "Upload the generated JSON on GSTN Website"
            },
            {
              "level": 2,
              "text": "Verify the Data on GSTN for its Correctness"
            },
            {
              "level": 2,
              "text": "Make payment of GST, if Payable. In DRC 3"
            },
            {
              "level": 2,
              "text": "Download GST Paid Challan in PDF in particular folder of Client"
            },
            {
              "level": 2,
              "text": "Offset the Liability in GSTR 4 on the GSTN Website."
            },
            {
              "level": 2,
              "text": "Get OPT or DSC to File GSTR 4."
            }
          ]
        },
        {
          "title": "Download GSTR 4 and DRC 3 in PDF in particular folder of the Clients",
          "items": []
        },
        {
          "title": "Sent Email to Client",
          "items": [
            {
              "level": 2,
              "text": "GST Paid Challan PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "GSTR 4 PDF Downloaded from GSTN"
            },
            {
              "level": 2,
              "text": "DRC 3 PDF Downloaded from GSTN"
            }
          ]
        },
        {
          "title": "Information to Senior of completion of the Returns by Assignment of this task.",
          "items": [
            {
              "level": 2,
              "text": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)"
            }
          ]
        },
        {
          "title": "Make Entry to Office Register i.e. \"Work List FY 2020 21\"",
          "items": []
        }
      ],
      "rawRowCount": 72
    },
    {
      "id": "tds_returns",
      "sheetIndex": 6,
      "sheetName": "TDS Returns (Basic)",
      "title": "24Q / 26Q / 27Q / 27EQ",
      "note": null,
      "portalUrls": [
        "https://www.incometax.gov.in",
        "https://www.tdscpc.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "TDS Transaction Details in Excel / Hard Copies",
        "TDS Paid Challans (for 24Q / 26Q / 27Q / 27EQ)",
        "Party PANs & Section-wise Deduction Breakup"
      ],
      "closingDeliverables": [
        "Form 16A and/or Form 16",
        "Copy of Form 27A",
        "Copy of Provisional Receipts (PRN)"
      ],
      "internalControls": [
        "Preliminary Work – Verification of Previous Quarter’s TDS Returns",
        "Change Due Date of Follow up to above mention Date",
        "Follow Up",
        "Next Follow Up, if Data not received on given Date. (to be Given)",
        "Verification of the Data for its Correctness by Senior ( Approve or Comment)",
        "Assign Verification Task to Senior",
        "Make Entry to Office Register"
      ],
      "sections": [
        {
          "title": "Send Whatsapp Msg to Group (by Group admin or Admins)",
          "items": []
        },
        {
          "title": "Preliminary Work – Verification of Previous Quarter’s TDS Returns",
          "items": [
            {
              "level": 2,
              "text": "Check whether, Previous Quarters PRN and Unique is Entered in Winman TDS"
            },
            {
              "level": 2,
              "text": "Check whether, Previous Quarters Scanned Copy of PRN Receipt in Client folder downloaded from Income Tax Website"
            }
          ]
        },
        {
          "title": "Reminder Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Communicate with Client Ask for TDS Transaction Details in Excel / Hard Copies and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Data on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Data Received / To be Received and Entry in Winman TDS ( 24Q, 26Q, 27Q and 27EQ)",
          "items": [
            {
              "level": 2,
              "text": "Data Entry by our Office ( in Tally / Excel / Winman TDS) (Write in Comments)"
            },
            {
              "level": 3,
              "text": "TDS Challans"
            },
            {
              "level": 3,
              "text": "TDS Transactions"
            },
            {
              "level": 2,
              "text": "Once Data is Ready then, Verify the Data"
            },
            {
              "level": 2,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            }
          ]
        },
        {
          "title": "Assign Verification Task to Senior",
          "items": []
        },
        {
          "title": "Filling of 24Q, 26Q, 27Q and 27EQ",
          "items": [
            {
              "level": 2,
              "text": "Prepare E Return from Winman TDS."
            },
            {
              "level": 2,
              "text": "Upload the generated e-return on Income Tax Website or submit is to NSDL Centre."
            }
          ]
        },
        {
          "title": "Before Closing of The Return",
          "items": [
            {
              "level": 2,
              "text": "Update Current Quarter Winman TDS Provisional Receipt No. And Receipt No. In Winman TDS"
            },
            {
              "level": 2,
              "text": "Request for Download of Form 16A and/or Form 16"
            },
            {
              "level": 2,
              "text": "Download the Form 16A and/or Form 16"
            },
            {
              "level": 2,
              "text": "Assign Verification Task to Senior"
            }
          ]
        },
        {
          "title": "Sent Email to Client",
          "items": [
            {
              "level": 2,
              "text": "Form 16A and/or Form 16"
            },
            {
              "level": 2,
              "text": "Copy of Form 27A"
            },
            {
              "level": 2,
              "text": "Copy of Provisional Receipts"
            }
          ]
        },
        {
          "title": "Make Entry to Office Register",
          "items": []
        }
      ],
      "rawRowCount": 34
    },
    {
      "id": "ptrc_returns",
      "sheetIndex": 7,
      "sheetName": "PTRC Returns (Basic)",
      "title": "PTRC Returns Monthly or Annually.",
      "note": null,
      "portalUrls": [
        "https://mahagst.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "PTRC Transaction / Salary Register Details in Excel or Hard Copies",
        "Employee Slab-wise PT Deduction Summary",
        "PTRC Tax Paid Challan Copy (if paid directly by client)"
      ],
      "closingDeliverables": [
        "PTRC Tax Paid Challan (mahagst.gov.in)",
        "PTRC Form IIIB Return Acknowledgement"
      ],
      "internalControls": [
        "Change Due Date of Follow up to above mention Date",
        "Follow Up",
        "Next Follow Up, if Data not received on given Date. (to be Given)",
        "Assign Verification Task to Senior",
        "Verification of the Data for its Correctness by Senior ( Approve or Comment)",
        "Make Entry to Office Register"
      ],
      "sections": [
        {
          "title": "Send Whatsapp Msg to Group (by Group admin or Admins)",
          "items": []
        },
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Check whether, Previous Months Acknowledgement is downloaded from “mahagst.gov.in” in Client folder."
            },
            {
              "level": 2,
              "text": "Check whether, Previous Months PTRC Tax Paid challan is downloaded from “mahagst.gov.in” in Client folder."
            },
            {
              "level": 2,
              "text": "Check whether, Latest return Template is downloaded from “mahagst.gov.in” i.e. Form IIIB."
            }
          ]
        },
        {
          "title": "Reminder Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Communicate with Client Ask for PTRC Transaction Details in Excel / Hard Copies and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Data on specific Date (Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Data Received / To be Received and Entry in Template Form IIIB.",
          "items": [
            {
              "level": 2,
              "text": "Create a Copy of latest Template giving proper name and month for Financial Year. (Write in Comments)"
            },
            {
              "level": 2,
              "text": "Make payment of PTRC on mahagst.gov.in or Get a copy from the client."
            },
            {
              "level": 2,
              "text": "Fill up the Form IIIB for the Month with details and Tax paid challan Details."
            },
            {
              "level": 2,
              "text": "Once Data is Ready then, Verify the Data"
            },
            {
              "level": 2,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 2,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            }
          ]
        },
        {
          "title": "Filling of Form IIIB",
          "items": [
            {
              "level": 2,
              "text": "Prepare E Return by pressing “ Press to Validate” and a notepad file will be generated on the Desktop."
            },
            {
              "level": 2,
              "text": "Upload the generated e-return on mahagst.gov.in"
            }
          ]
        },
        {
          "title": "Assign Verification Task to Senior",
          "items": []
        },
        {
          "title": "Before Closing of The Return",
          "items": [
            {
              "level": 2,
              "text": "Download the Tax Paid Challan for the month."
            },
            {
              "level": 2,
              "text": "Download the Acknowledgement of the Return filed form mahagst.gov.in"
            }
          ]
        },
        {
          "title": "Sent Email to Client",
          "items": [
            {
              "level": 2,
              "text": "Tax Paid Challan."
            },
            {
              "level": 2,
              "text": "Acknowledgement of Return"
            }
          ]
        },
        {
          "title": "Make Entry to Office Register",
          "items": []
        }
      ],
      "rawRowCount": 33
    },
    {
      "id": "ptec_returns",
      "sheetIndex": 8,
      "sheetName": "PTEC Returns (Basic)",
      "title": "PTEC Returns For Financial Year (Annually Once in Advance)",
      "note": "Source Sheet 8 ('PTEC Returns (Basic)') in the 2021 ODS duplicated PTRC Form IIIB rows; PTEC Annual Advance Payment steps from Sheet 0/1 ('PTEC Returns For Financial Year') are surfaced first alongside the raw sheet.",
      "portalUrls": [
        "https://mahagst.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "PTEC Enrolment Certificate / TIN Details (for mahagst.gov.in Annual Advance Payment)"
      ],
      "closingDeliverables": [
        "PTEC Tax Paid Challan (sent via Email / WhatsApp to Client)"
      ],
      "internalControls": [
        "Change Due Date of Follow up to above mention Date",
        "Follow Up",
        "Next Follow Up, if Data not received on given Date. (to be Given)",
        "Assign Verification Task to Senior",
        "Verification of the Data for its Correctness by Senior ( Approve or Comment)",
        "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)",
        "Make Entry to Office Register"
      ],
      "sections": [
        {
          "title": "PTEC Returns For Financial Year (Annually Once in Advance — from Master Sheet)",
          "items": [
            {
              "level": 2,
              "text": "Go to mahagst.gov.in website and Make the Payment online."
            },
            {
              "level": 2,
              "text": "Download the Tax Paid Chalan for the year/period."
            },
            {
              "level": 2,
              "text": "Make Entry to Office Register."
            },
            {
              "level": 2,
              "text": "Sent Tax paid Challan via Email to Client."
            }
          ]
        },
        {
          "title": "Send Whatsapp Msg to Group (by Group admin or Admins)",
          "items": []
        },
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Check whether, Previous Months Acknowledgement is downloaded from “mahagst.gov.in” in Client folder."
            },
            {
              "level": 2,
              "text": "Check whether, Previous Months PTRC Tax Paid challan is downloaded from “mahagst.gov.in” in Client folder."
            },
            {
              "level": 2,
              "text": "Check whether, Latest return Template is downloaded from “mahagst.gov.in” i.e. Form IIIB."
            }
          ]
        },
        {
          "title": "Reminder Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Communicate with Client Ask for PTRC Transaction Details in Excel / Hard Copies and details required, get Date of Submission (Write Date/Days in Comment)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Data not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt of Data."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Data on specific Date (Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Data Received / To be Received and Entry in Template Form IIIB.",
          "items": [
            {
              "level": 2,
              "text": "Create a Copy of latest Template giving proper name and month for Financial Year. (Write in Comments)"
            },
            {
              "level": 2,
              "text": "Make payment of PTRC on mahagst.gov.in or Get a copy from the client."
            },
            {
              "level": 2,
              "text": "Fill up the Form IIIB for the Month with details and Tax paid challan Details."
            },
            {
              "level": 2,
              "text": "Once Data is Ready then, Verify the Data"
            },
            {
              "level": 2,
              "text": "Assign Verification Task to Senior"
            },
            {
              "level": 2,
              "text": "Verification of the Data for its Correctness by Senior ( Approve or Comment)"
            }
          ]
        },
        {
          "title": "Filling of Form IIIB",
          "items": [
            {
              "level": 2,
              "text": "Prepare E Return by pressing “ Press to Validate” and a notepad file will be generated on the Desktop."
            },
            {
              "level": 2,
              "text": "Upload the generated e-return on mahagst.gov.in"
            }
          ]
        },
        {
          "title": "Before Closing of The Return",
          "items": [
            {
              "level": 2,
              "text": "Download the Tax Paid Challan for the month."
            },
            {
              "level": 2,
              "text": "Download the Acknowledgement of the Return filed form mahagst.gov.in"
            },
            {
              "level": 2,
              "text": "Assign Verification Task to Senior"
            }
          ]
        },
        {
          "title": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)",
          "items": []
        },
        {
          "title": "Sent Email to Client",
          "items": [
            {
              "level": 2,
              "text": "Tax Paid Challan."
            },
            {
              "level": 2,
              "text": "Acknowledgement of Return"
            }
          ]
        },
        {
          "title": "Make Entry to Office Register",
          "items": []
        }
      ],
      "rawRowCount": 34
    },
    {
      "id": "gstr_9",
      "sheetIndex": 9,
      "sheetName": "GSTR 9",
      "title": "GSTR 9 / GSTR 9A / GSTR 9B",
      "note": null,
      "portalUrls": [
        "https://www.gst.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "Annual Rate-wise Monthly Sales, Purchases, Debit Note & Credit Note Summary",
        "Audited / Final Trading P&L and Balance Sheet Copies",
        "Pending GST Invoices / RCM & ITC Reversal Details for the FY"
      ],
      "closingDeliverables": [
        "Final Filed GSTR 9 / 9A & Acknowledgement PDF",
        "GSTR 9 vs Books of Accounts Reconciliation Statement"
      ],
      "internalControls": [],
      "sections": [
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Prepare / Verify Annual GSTR 9 Summary"
            },
            {
              "level": 2,
              "text": "Prepare / Verify Annual GSTR 9A Summary"
            },
            {
              "level": 2,
              "text": "Prepare / Verify Annual Rate-wise Monthly Sales, Purchases, Debit Note & Credit note Summary"
            },
            {
              "level": 2,
              "text": "Download GSTR 9 Draft"
            },
            {
              "level": 2,
              "text": "Keep Ready Scanned Copies of TPL and BS"
            },
            {
              "level": 2,
              "text": "Download GSTR 2A Monthly and Prepare a Annual Statement from GSRT 2A."
            }
          ]
        },
        {
          "title": "Verify Annual GSTR 2A Statement with Purchases Register",
          "items": []
        },
        {
          "title": "Verify Reconcliation of Statements with Books of Accounts",
          "items": []
        },
        {
          "title": "Verify Credit Availed and Utilized",
          "items": []
        },
        {
          "title": "Calculate Differences, if Any",
          "items": []
        },
        {
          "title": "Calculate CGST, SGST, IGST Taxes if Required to be Paid?",
          "items": []
        },
        {
          "title": "GSTR 9 and Books of Accounts Should Tally, Verify?",
          "items": []
        },
        {
          "title": "Fill up GSTR 9 online",
          "items": []
        },
        {
          "title": "Verify GSTR 9 online",
          "items": []
        },
        {
          "title": "File GSTR 9",
          "items": []
        },
        {
          "title": "Download Final GSTR 9 and its Ack.",
          "items": []
        }
      ],
      "rawRowCount": 19
    },
    {
      "id": "gstr_9c",
      "sheetIndex": 10,
      "sheetName": "GSTR 9C",
      "title": "GSTR 9C",
      "note": null,
      "portalUrls": [
        "https://www.gst.gov.in"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "Audited Trading P&L and Balance Sheet Copies",
        "Signed Management Representation & Observation Confirmation",
        "Class-2/3 DSC Token (if applicable) for GSTR 9C JSON Signing"
      ],
      "closingDeliverables": [
        "Filed GSTR 9C & Acknowledgement PDF",
        "GSTR 9C Reconciliation & Observation Sheet"
      ],
      "internalControls": [],
      "sections": [
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Download Final GSTR 9"
            },
            {
              "level": 2,
              "text": "Download Draft GSTR 9C"
            }
          ]
        },
        {
          "title": "Prepare GSTR 9C in Offline Utility",
          "items": []
        },
        {
          "title": "Prepare Observation Sheet",
          "items": []
        },
        {
          "title": "Digitally Sign Form GSTR 9C",
          "items": []
        },
        {
          "title": "Upload the JSON File Along with TPL and BS.",
          "items": []
        },
        {
          "title": "Verify GSTR 9C Draft online",
          "items": []
        },
        {
          "title": "File GSTR 9C",
          "items": []
        },
        {
          "title": "Download GSTR 9C and Its Ack.",
          "items": []
        }
      ],
      "rawRowCount": 12
    },
    {
      "id": "itr_non_audit",
      "sheetIndex": 11,
      "sheetName": "Income Tax Non Audit Returns",
      "title": "Non Audit Income Tax Returns",
      "note": null,
      "portalUrls": [
        "https://www.incometax.gov.in",
        "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u",
        "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "Bank Statements for all Bank & Loan Accounts (Full FY)",
        "Sales, Purchase & Business Income/Expense Summary (if business/profession)",
        "Cash Investment Proofs (LIC Premium, Mediclaim, RD, PPF, 80C/80D)",
        "Addition to Fixed Assets & Depreciation Details",
        "Form 16 / Salary Certificate & Capital Gains Statements (if applicable)",
        "New Clients Only — KYC Folder: PAN Card, Aadhaar Card, Passport, GSTN Certificate, Partnership Deed (if any), Udyam Aadhaar"
      ],
      "closingDeliverables": [
        "ITR-V Acknowledgement Copy",
        "Computation of Income PDF",
        "Trading Profit & Loss (TPL) PDF",
        "Balance Sheet PDF",
        "Tax Paid Challan Copy & Fee Note"
      ],
      "internalControls": [
        "Change Due Date of Follow up to above mention Date",
        "Follow Up",
        "Next Follow Up, if Details are not received on given Date. (to be Given)",
        "If Details are received Partly, then Change Due date of Follow up.",
        "Follow Up for Incomplete details ( Please Change Due Date of Follow up to next follow up Date)",
        "Create / Reset Income Tax User ID and Password, if required",
        "If Password needs to be changed",
        "Change the Password ( mention Changed Password in Comment)"
      ],
      "sections": [
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Find Previous Year PDF / Excel files of “Computation, TPL and Balance Sheet, Bank Analysis, etc” in “Income Tax Return” - Yearwise Folder of particular Client."
            },
            {
              "level": 2,
              "text": "If Above Statements are not available, First make/ download PDF/Excel files of “Computation, TPL and Balance Sheet, Bank Analysis, etc”."
            },
            {
              "level": 2,
              "text": "From Previous Year Trading Profit & Loss and Balance Sheet, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "From Previous Year Computation of Income, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "From Previous Year Tally / Excel file, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS”, \"Form AIS\" and \"Form TIS\" in PDF as well as Winman CA ERP."
            }
          ]
        },
        {
          "title": "Reminder Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Send the list of requirements via Email to the Client."
            },
            {
              "level": 2,
              "text": "Communicate with Client, get Date of Submission of Detail to the Office (Write Date/Days in Comment)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Details are not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "If Details are received Partly, then Change Due date of Follow up."
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt / Partial receipt of Details."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Details on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up for Incomplete details ( Please Change Due Date of Follow up to next follow up Date)",
          "items": []
        },
        {
          "title": "Only in Case of New Client,",
          "items": [
            {
              "level": 2,
              "text": "Send a Form Link to Client (For Basic Details)"
            },
            {
              "level": 2,
              "text": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u"
            },
            {
              "level": 2,
              "text": "Send a Form Link to Client (Check list for Income Tax Return - Details to be collected)"
            },
            {
              "level": 2,
              "text": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
            }
          ]
        },
        {
          "title": "Create / Update Record ( in case of New Clients Only)",
          "items": [
            {
              "level": 2,
              "text": "Create a Index Entry in Office Index File ( For salary return clients Index number will be give after final return is completed)"
            },
            {
              "level": 2,
              "text": "Create a Folder in Client Data / Salary Return (The Structure is available in formats Folder)"
            },
            {
              "level": 2,
              "text": "In Permanent Files, create Documents Folder. (Scan and keep Following documents)"
            },
            {
              "level": 3,
              "text": "PAN Card"
            },
            {
              "level": 3,
              "text": "Aadhaar Card"
            },
            {
              "level": 3,
              "text": "Passport"
            },
            {
              "level": 3,
              "text": "GSTN Certificate"
            },
            {
              "level": 3,
              "text": "Parnter Ship Deed, if available"
            },
            {
              "level": 3,
              "text": "Udyog Aadhaar, etc any other Documents"
            },
            {
              "level": 2,
              "text": "Create a new file in Winman CA ERP and Enter the Basic Details. ( Save the File)"
            },
            {
              "level": 2,
              "text": "Create / Reset Income Tax User ID and Password, if required"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"Income Tax Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Logging out and Again Logging in."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Check Action required on Income Tax Portal."
            },
            {
              "level": 2,
              "text": "Check E-verification Pending on Income Tax Portal."
            }
          ]
        },
        {
          "title": "Import / Create Record ( in case of regular clients)",
          "items": [
            {
              "level": 2,
              "text": "Import / Create a new file in Winman CA ERP and Enter the Basic Details. ( Save the File)"
            },
            {
              "level": 2,
              "text": "Reset Income Tax User ID and Password, if required"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"Income Tax Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Loging out and Again Loging in."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Check Action required on Income Tax Portal."
            },
            {
              "level": 2,
              "text": "Check E-verification Pending on Income Tax Portal."
            }
          ]
        },
        {
          "title": "Data Collection Completed Date ( Please mention Date in comment)",
          "items": []
        },
        {
          "title": "Data Entry / Data processing",
          "items": [
            {
              "level": 2,
              "text": "Prepare Bank Summary in Excel for all Bank Accounts as well as Loan Accounts."
            },
            {
              "level": 2,
              "text": "Enter the Bank and Loan Summary’s in Tally"
            },
            {
              "level": 2,
              "text": "Other Data Entry in Tally:"
            },
            {
              "level": 3,
              "text": "Cash Investment i.e. LIC Premium, Mediclaim Premium, RD, PPF, etc."
            },
            {
              "level": 3,
              "text": "Addition to Fixed assets"
            },
            {
              "level": 3,
              "text": "Depreciation for the Year."
            },
            {
              "level": 3,
              "text": "Cash Adjustment entries"
            },
            {
              "level": 2,
              "text": "Clear the Suspense Account"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Debtors"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Creditors"
            },
            {
              "level": 2,
              "text": "Confirm the Bank and Loan balances"
            },
            {
              "level": 2,
              "text": "Make Provision for Expenses, Taxes and Professional Fees"
            },
            {
              "level": 2,
              "text": "Confirm the Capital account and Drawings"
            }
          ]
        },
        {
          "title": "Data Entry in Winman CA ERP",
          "items": [
            {
              "level": 2,
              "text": "Review the Basic data imported in Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Import the TB from Tally Directly to Winman"
            },
            {
              "level": 2,
              "text": "Enter Data in Computation Window of Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Enter Data in ITR Window of Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Arrive at Estimated Tax Payable"
            }
          ]
        },
        {
          "title": "Assign Review and Finalisation Task to Senior",
          "items": []
        },
        {
          "title": "Verification of the Data for its Correctness by Senior ( Approve or Comment)",
          "items": [
            {
              "level": 2,
              "text": "Review Bank and Loan Summaries prepared."
            },
            {
              "level": 2,
              "text": "Review the TPL and Balance Sheet items and reconfirm the Balances"
            },
            {
              "level": 2,
              "text": "Finalise the Accounts in Excel / Tally"
            },
            {
              "level": 2,
              "text": "Review the Winman CA ERP Data, if required make corrections."
            }
          ]
        },
        {
          "title": "Finalise the Tax payable and Intimate / Communicate to Client.",
          "items": [
            {
              "level": 2,
              "text": "Make Tax payment"
            },
            {
              "level": 2,
              "text": "Download the Tax paid Challan in particular Clients Specific Folder."
            },
            {
              "level": 2,
              "text": "Enter Challan Details in Winman CA ERP"
            }
          ]
        },
        {
          "title": "Final Review and Return by Senior:",
          "items": [
            {
              "level": 2,
              "text": "Upload the ITR on income tax website ( Enter Date in Comment)"
            },
            {
              "level": 2,
              "text": "E- Verification of ITR V ( Enter Date in comment)"
            },
            {
              "level": 2,
              "text": "Assign “Before Closing of the Return” to Assistants"
            }
          ]
        },
        {
          "title": "Before Closing of The Return",
          "items": [
            {
              "level": 2,
              "text": "Transfer “ITR V “ Copy to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Transfer “Tax Paid Challan “ Copy to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Computation of Income “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “TPL “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Balance Sheet “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Trail Balance “ in Clients Folder in year-wise folder. ( Complete with Opening as well as Closing Balances in Detail)"
            },
            {
              "level": 2,
              "text": "Take Print – one copy of Each of the above."
            }
          ]
        },
        {
          "title": "Make Entry to Office Register",
          "items": []
        },
        {
          "title": "Hand over a Copy or Sent vai Email to Client which includes ITR V, Computation, TPL, Balance Sheet, Tax Paid Challan and Fee Note",
          "items": []
        }
      ],
      "rawRowCount": 99
    },
    {
      "id": "itr_audit",
      "sheetIndex": 12,
      "sheetName": "Income Tax Audit Returns",
      "title": "Audit Income Tax Returns",
      "note": null,
      "portalUrls": [
        "https://www.incometax.gov.in",
        "https://www.mca.gov.in",
        "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u",
        "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
      ],
      "formLinks": [],
      "clientDocumentsRequired": [
        "Bank Statements for all Bank & Loan Accounts (Full FY)",
        "Complete Tally / Books Backup, Debtors & Creditors Confirmation, Cash & Stock Details",
        "Cash Investment Proofs (LIC Premium, Mediclaim, RD, PPF)",
        "Fixed Assets Additions & Depreciation Schedule",
        "Tax / Statutory Compliance Challans & Previous Audit Reports",
        "Client Signature on Printed Profit & Loss, Balance Sheet & Audit Approvals",
        "New Clients Only — KYC Folder: PAN Card, Aadhaar Card, Passport, GSTN Certificate, Partnership Deed, Udyam Aadhaar"
      ],
      "closingDeliverables": [
        "Form 3CA / 3CB and Form 3CD Audit Report Copies",
        "ITR-V Acknowledgement Copy",
        "Computation of Income PDF",
        "Trading Profit & Loss (TPL), Balance Sheet & Trial Balance (Opening + Closing) PDFs",
        "Statutory Audit Reports & ROC Form MGT-14 / AOC-4 PDFs (if Company)",
        "Tax Paid Challan Copy & Fee Note"
      ],
      "internalControls": [
        "Change Due Date of Follow up to above mention Date",
        "Follow Up",
        "Next Follow Up, if Details are not received on given Date. (to be Given)",
        "If Details are received Partly, then Change Due date of Follow up.",
        "Follow Up for Incomplete details ( Please Change Due Date of Follow up to next follow up Date)",
        "Create / Reset Income Tax User ID and Password, if required",
        "If Password needs to be changed",
        "Change the Password ( mention Changed Password in Comment)"
      ],
      "sections": [
        {
          "title": "Preliminary Work",
          "items": [
            {
              "level": 2,
              "text": "Find Previous Year PDF / Excel files of “Reports, Computation, TPL and Balance Sheet, Bank Analysis, etc” in “Income Tax Return” - Yearwise Folder of particular Client."
            },
            {
              "level": 2,
              "text": "If Above Statements are not available, First make/ download PDF/Excel files of “Reports, Computation, TPL and Balance Sheet, Bank Analysis, etc”."
            },
            {
              "level": 2,
              "text": "From Previous Year Trading Profit & Loss and Balance Sheet, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "From Previous Year Computation of Income, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "From Previous Year Tally / Excel file, prepare a List of Details required in Excel / NotePad file."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            }
          ]
        },
        {
          "title": "Reminder Call to Client",
          "items": [
            {
              "level": 2,
              "text": "Send the list of requirements via Email to the Client."
            },
            {
              "level": 2,
              "text": "Communicate with Client, get Date of Submission of Detail to the Office (Write Date/Days in Comment)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up",
          "items": [
            {
              "level": 2,
              "text": "Next Follow Up, if Details are not received on given Date. (to be Given)"
            },
            {
              "level": 2,
              "text": "If Details are received Partly, then Change Due date of Follow up."
            },
            {
              "level": 2,
              "text": "Communicate with Senior and Inform about non receipt / Partial receipt of Details."
            },
            {
              "level": 2,
              "text": "Ask Client to Submit Details on specific Date ( Wirte Date in Comments)"
            },
            {
              "level": 2,
              "text": "Change Due Date of Follow up to above mention Date"
            }
          ]
        },
        {
          "title": "Follow Up for Incomplete details ( Please Change Due Date of Follow up to next follow up Date)",
          "items": []
        },
        {
          "title": "Only in Case of New Client,",
          "items": [
            {
              "level": 2,
              "text": "Send a Form Link to Client (For Basic Details)"
            },
            {
              "level": 2,
              "text": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u"
            },
            {
              "level": 2,
              "text": "Send a Form Link to Client (Check list for Income Tax Return - Details to be collected)"
            },
            {
              "level": 2,
              "text": "https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u"
            }
          ]
        },
        {
          "title": "Create / Update Record ( in case of New Clients Only)",
          "items": [
            {
              "level": 2,
              "text": "Create a Index Entry in Office Index File ( For salary return clients Index number will be give after final return is completed)"
            },
            {
              "level": 2,
              "text": "Create a Folder in Client Data / Salary Return (The Structure is available in formats Folder)"
            },
            {
              "level": 2,
              "text": "In Permanent Files, create Documents Folder. (Scan and keep Following documents)"
            },
            {
              "level": 3,
              "text": "PAN Card"
            },
            {
              "level": 3,
              "text": "Aadhaar Card"
            },
            {
              "level": 3,
              "text": "Passport"
            },
            {
              "level": 3,
              "text": "GSTN Certificate"
            },
            {
              "level": 3,
              "text": "Parnter Ship Deed, if available"
            },
            {
              "level": 3,
              "text": "Udyog Aadhaar, etc any other Documents"
            },
            {
              "level": 2,
              "text": "Create a new file in Winman CA ERP and Enter the Basic Details. ( Save the File)"
            },
            {
              "level": 2,
              "text": "Create / Reset Income Tax User ID and Password, if required"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"Income Tax Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Loging out and Again Loging in."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Check Action required on Income Tax Portal."
            },
            {
              "level": 2,
              "text": "Check E-verification Pending on Income Tax Portal."
            }
          ]
        },
        {
          "title": "Import / Create Record ( in case of regular clients)",
          "items": [
            {
              "level": 2,
              "text": "Import / Create a new file in Winman CA ERP and Enter the Basic Details. ( Save the File)"
            },
            {
              "level": 2,
              "text": "Reset Income Tax User ID and Password, if required"
            },
            {
              "level": 3,
              "text": "If Password needs to be changed"
            },
            {
              "level": 3,
              "text": "Change the Password ( mention Changed Password in Comment)"
            },
            {
              "level": 3,
              "text": "Update the New password in \"Income Tax Record Sheet\"."
            },
            {
              "level": 3,
              "text": "Verify the Password by Loging out and Again Loging in."
            },
            {
              "level": 2,
              "text": "Download ”Form 26AS” in PDF as well as Winman CA ERP."
            },
            {
              "level": 2,
              "text": "Check Action required on Income Tax Portal."
            },
            {
              "level": 2,
              "text": "Check E-verification Pending on Income Tax Portal."
            }
          ]
        },
        {
          "title": "Data Collection Completed Date ( Please mention Date in comment)",
          "items": []
        },
        {
          "title": "Data Entry / Data processing",
          "items": [
            {
              "level": 2,
              "text": "Prepare Bank Summary in Excel for all Bank Accounts as well as Loan Accounts."
            },
            {
              "level": 2,
              "text": "Enter the Bank and Loan Summary’s in Tally"
            },
            {
              "level": 2,
              "text": "Other Data Entry in Tally:"
            },
            {
              "level": 3,
              "text": "Cash Investment i.e. LIC Premium, Mediclaim Premium, RD, PPF, etc."
            },
            {
              "level": 3,
              "text": "Addition to Fixed assets"
            },
            {
              "level": 3,
              "text": "Depreciations for the Year."
            },
            {
              "level": 3,
              "text": "Cash Adjustment entries"
            },
            {
              "level": 2,
              "text": "Clear the Suspense Account"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Debtors"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Creditors"
            },
            {
              "level": 2,
              "text": "Confirm the Bank and Loan balances"
            },
            {
              "level": 2,
              "text": "Make Provision for Expenses, Taxes and Professional Fees"
            },
            {
              "level": 2,
              "text": "Confirm the Capital account and Drawings"
            }
          ]
        },
        {
          "title": "Data Verification",
          "items": [
            {
              "level": 2,
              "text": "Opening Balance Verification"
            },
            {
              "level": 2,
              "text": "Verify Bank Statements with Summary in Excel for all Bank Accounts as well as Loan Accounts."
            },
            {
              "level": 2,
              "text": "Verify the Bank and Loan Summary’s in Tally"
            },
            {
              "level": 2,
              "text": "Other Data Verification in Tally:"
            },
            {
              "level": 3,
              "text": "Cash Investment i.e. LIC Premium, Mediclaim Premium, RD, PPF, etc."
            },
            {
              "level": 3,
              "text": "Addition to Fixed assets"
            },
            {
              "level": 3,
              "text": "Depreciations for the Year."
            },
            {
              "level": 3,
              "text": "Cash Adjustment entries"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Debtors"
            },
            {
              "level": 2,
              "text": "Confirm the Balances of Creditors"
            },
            {
              "level": 2,
              "text": "Confirm the Bank and Loan balances"
            },
            {
              "level": 2,
              "text": "Verification of Expenses, Taxes and Outstanding Expenses"
            },
            {
              "level": 2,
              "text": "Confirm the Capital account and Drawings"
            }
          ]
        },
        {
          "title": "Data Entry in Winman CA ERP",
          "items": [
            {
              "level": 2,
              "text": "Review the Basic data imported in Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Import the TB from Tally Directly to Winman"
            },
            {
              "level": 2,
              "text": "Enter Data in Computation Window of Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Enter Data in ITR Window of Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Arrive at Estimated Tax Payable"
            }
          ]
        },
        {
          "title": "Assign Review and Finalisation Task to Senior",
          "items": [
            {
              "level": 2,
              "text": "Fill up the Form 3CB or 3CA and Form 3CD in Winman."
            },
            {
              "level": 2,
              "text": "Add Various Note for Form 3CA or 3CAB and From 3CD in Winman from Excel sheet."
            },
            {
              "level": 2,
              "text": "Add ICDS Discloures in Winman"
            }
          ]
        },
        {
          "title": "Verification of the Data for its Correctness by Senior ( Approve or Comment)",
          "items": [
            {
              "level": 2,
              "text": "Review Bank and Loan Summaries prepared."
            },
            {
              "level": 2,
              "text": "Review the TPL and Balance Sheet items and reconfirm the Balances"
            },
            {
              "level": 2,
              "text": "Finalise the Accounts in Excel / Tally"
            },
            {
              "level": 2,
              "text": "Review the Winman CA ERP Data, if required make corrections."
            }
          ]
        },
        {
          "title": "Finalise the Tax payable and Intimate / Communicate to Client.",
          "items": [
            {
              "level": 2,
              "text": "Make Tax payment"
            },
            {
              "level": 2,
              "text": "Download the Tax paid Challan in particular Clients Specific Folder."
            },
            {
              "level": 2,
              "text": "Enter Challan Details in Winman CA ERP"
            },
            {
              "level": 2,
              "text": "Obtain Client Signature on Profit and Loss and Balance Sheet alongwith Other Sheets"
            },
            {
              "level": 2,
              "text": "Scan the Copies of Profit and Loss and Balance Sheet alongwith Other Sheets"
            }
          ]
        },
        {
          "title": "Final Review and Return by Senior:",
          "items": [
            {
              "level": 2,
              "text": "Upload the Form 3CA or 3CB and Form 3CD on income tax website along with Financial Statements ( Enter Date in Comment)"
            },
            {
              "level": 2,
              "text": "Get the Form 3CA or 3CB and From 3CD approved online from Client."
            },
            {
              "level": 2,
              "text": "Upload the ITR on income tax website ( Enter Date in Comment)"
            },
            {
              "level": 2,
              "text": "E- Verification of ITR V ( Enter Date in comment)"
            },
            {
              "level": 2,
              "text": "Assign “Before Closing of the Return” to Assistants"
            }
          ]
        },
        {
          "title": "Before Closing of The Return",
          "items": [
            {
              "level": 2,
              "text": "Transfer “Form 3CA or 3CB and From 3CD“ Copies to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Transfer “ITR V “ Copy to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Transfer “Tax Paid Challan “ Copy to Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Computation of Income “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “TPL “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Balance Sheet “ in Clients Folder in year-wise folder"
            },
            {
              "level": 2,
              "text": "Create PDF of “Trail Balance “ in Clients Folder in year-wise folder. ( Complete with Opening as well as Closing Balances in Detail)"
            },
            {
              "level": 2,
              "text": "Take Print – one copy of Each of the above."
            }
          ]
        },
        {
          "title": "Final Verification by Senior ( Mark The task as Complete only if All tasks are completed, Else assign incomplete tasks to other Members)",
          "items": []
        },
        {
          "title": "Make Entry to Office Register",
          "items": []
        },
        {
          "title": "Hand over a Copy or Sent vai Email to Client which includes Audit Reports, ITR V, Computation, TPL, Balance Sheet, Tax Paid Challan and Fee Note",
          "items": []
        }
      ],
      "rawRowCount": 122
    }
  ]
};
