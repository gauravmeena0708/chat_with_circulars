import axios from 'axios';
import * as cheerio from 'cheerio';
import * as fs from 'fs';
import { url } from 'inspector';

// --- Configuration ---
const CIRCULAR_DATA_FILE = "public/circular-data.json";

const HEADERS = {
    'Host': 'www.epfindia.gov.in',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64; rv:55.0) Gecko/20100101 Firefox/55.0',
    'Accept': 'text/html, */*; q=0.01',
    'Accept-Language': 'en-US,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate, br',
    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    'X-Requested-With': 'XMLHttpRequest',
    'Referer': 'https://www.epfindia.gov.in/site_en/Contact_office_wise.php?id=MHEM',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1'
};

const YEAR_PARAMS = [
    "yr=2025-2026", "yr=2024-2025", "yr=2023-2024", "yr=2022-2023",
    "yr=2021-2022", "yr=2020-2021", "yr=2019-2020", "yr=2018-2019",
    "yr=2017-2018", "yr=2016-2017", "yr=2015-2016", "yr=2014-2015",
    "yr=2013-2014", "yr=2012-2013", "yr=2011-2012", "yr=2010-2011",
    "yr=2009-2010", "yr=Old+Circulars",
];

interface CircularData {
    serial_no: string;
    title: string;
    circular_no: string;
    date: string;
    hindi_pdf_link: string | null;
    english_pdf_link: string | null;
}

// --- Utility Functions ---
function saveJsonFile(data: any, filepath: string) {
    try {
        fs.writeFileSync(filepath, JSON.stringify(data, null, 4), 'utf-8');
        console.log(`Data saved to ${filepath}`);
    } catch (error) {
        console.error(`Error saving data to ${filepath}:`, error);
    }
}

function getPdfLink(cell: cheerio.Element, baseUrl: string, $: cheerio.CheerioAPI): string | null {
    const linkTag = $(cell).find('a');
    if (linkTag && linkTag.attr('href')) {
        const relativeLink = linkTag.attr('href');
        return new URL(relativeLink!, baseUrl).href;
    }
    return null;
}


// --- Main Data Fetching Logic ---
async function fetchCircularMetadata() {
    const parsedCircularsData: CircularData[] = [];
    console.log("Starting to fetch circular metadata...");

    for (const q_param of YEAR_PARAMS) {
        const current_page_url = `https://www.epfindia.gov.in/site_en/get_cir_content.php?${q_param}`;
        console.log(`  Requesting URL: ${current_page_url}`);

        try {
            const response = await axios.get(current_page_url, { headers: HEADERS, timeout: 20000 });
            const $ = cheerio.load(response.data);
            console.log(`  Status Code: ${response.status} for ${q_param}`);

            const tableRows = $('tr');
            const dataRows = tableRows.slice(1); // Assuming first row is header

            dataRows.each((_, row) => {
                const cells = $(row).find('td');
                if (cells.length < 4) {
                    return;
                }

                const serial_no = $(cells[0]).text().trim();
                const subject_cell = cells[1];
                
                // Extract title
                const title = $(subject_cell).clone().find('br').remove().end().text().trim();

                // Extract circular number and date
                let circular_no_date_raw = '';
                let after_first_br = false;
                subject_cell.children.forEach((child) => {
                    if (child.type === 'tag' && child.name === 'br') {
                        if (!after_first_br) {
                            after_first_br = true;
                            return;
                        } else {
                            return;
                        }
                    }
                    if (after_first_br) {
                        if (child.type === 'text') {
                            circular_no_date_raw += $(child).text().trim() + ' ';
                        }
                    }
                });
                circular_no_date_raw = circular_no_date_raw.trim();

                let circular_no = "";
                let date_of_circular = "";
                const delimiter_dated = " dated ";
                const delimiter_date = " date ";

                let actual_delimiter = null;
                if (circular_no_date_raw.toLowerCase().includes(delimiter_dated)) {
                    actual_delimiter = delimiter_dated;
                } else if (circular_no_date_raw.toLowerCase().includes(delimiter_date)) {
                    actual_delimiter = delimiter_date;
                }

                if (actual_delimiter) {
                    const delimiter_pos = circular_no_date_raw.toLowerCase().indexOf(actual_delimiter);
                    const original_delimiter = circular_no_date_raw.substring(delimiter_pos, delimiter_pos + actual_delimiter.length);
                    
                    const parts = circular_no_date_raw.split(original_delimiter, 2);
                    circular_no = parts[0].trim();
                    if (parts.length > 1) {
                        date_of_circular = parts[1].trim();
                    }
                } else {
                    circular_no = circular_no_date_raw.trim();
                }

                const hindi_pdf_link = getPdfLink(cells[2], current_page_url, $);
                const english_pdf_link = getPdfLink(cells[3], current_page_url, $);

                const circular_data: CircularData = {
                    serial_no,
                    title,
                    circular_no,
                    date: date_of_circular,
                    hindi_pdf_link,
                    english_pdf_link
                };
                parsedCircularsData.push(circular_data);
            });
            console.log(`  Successfully processed ${q_param}`);

        } catch (error) {
            console.error(`  Error fetching ${q_param}:`, error);
        }
    }

    if (parsedCircularsData.length > 0) {
        if (!fs.existsSync('public')) {
            fs.mkdirSync('public');
        }
        saveJsonFile(parsedCircularsData, CIRCULAR_DATA_FILE);
    } else {
        console.log("No circular metadata was extracted.");
    }
    console.log("Finished fetching circular metadata.");
}

// --- Main Execution ---
(async () => {
    await fetchCircularMetadata();
    console.log("\nScript finished.");
})();
