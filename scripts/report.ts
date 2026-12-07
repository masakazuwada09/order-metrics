import { repeatCustomers, returnsByProduct, salesByDay, topProducts } from "../src/lib/metrics";
import { LAST_WEEK, TODAY } from "../src/lib/reporting-periods";

const { start, end } = LAST_WEEK;
console.log(`Today (fixed): ${TODAY}`);
console.log(`Range: ${start} to ${end}\n`);

console.log(`salesByDay("${start}", "${end}")`);
console.table(salesByDay(start, end));

console.log(`\ntopProducts("${start}", "${end}")  // default top 5`);
console.table(topProducts(start, end));

console.log(`\nrepeatCustomers("${start}", "${end}")`);
console.log(repeatCustomers(start, end));

console.log(`\nreturnsByProduct("${start}", "${end}")  // filtered on return_date`);
console.table(returnsByProduct(start, end));
