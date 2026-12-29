// The aisles of the shop, 50 levels each, and the 16 goods found in each one. After the last aisle they start again.
// Saved levels refer to goods by their place in the list, so after changing a list run node tools/goods/generate.js.
// `art` names the files in items/ with the drawings. Aisle 1 starts with the goods that are easiest to tell apart.
export const PER_AISLE = 50;

const aisle = (name, art, goods) => ({ name, art: art.split(' '), goods: goods.split(' ') });
export const THEMES = [
  aisle('Fruit & Veg', 'fruit', 'apple banana strawberry watermelon pineapple carrot avocado grapes mushroom corn aubergine pumpkin broccoli cherries lemon pear'),
  aisle('Bakery', 'bakery', 'bread doughnut cupcake croissant baguette pretzel cake-slice birthday-cake cinnamon-roll pie gingerbread-man eclair macarons cob-loaf hot-cross-bun jam-tart'),
  aisle('Cheese Counter', 'cheese fruit', 'cheese grapes pear brie cheddar blue-cheese edam camembert goat-log string-cheese grater cheese-knife crackers fondue cloche butter'),
  aisle('Tins & Jars', 'tins cheese', 'honey-jar jam-jar ketchup olives baked-beans soup tuna sardines sweetcorn pickles mustard peanut-butter passata tin-opener treacle pineapple-rings'),
  aisle('Breakfast', 'breakfast bakery cheese', 'cereal-box milk-carton orange-juice bread croissant butter jam-jar boiled-egg fried-egg pancakes waffle bacon toaster porridge yoghurt egg-box'),
  aisle('Tea & Coffee', 'tea', 'coffee-cup tea-tin milk-carton honey-jar teapot cafetiere moka-pot coffee-beans tea-bag kettle takeaway-cup sugar-cubes latte coffee-grinder milk-jug espresso-machine'),
  aisle('Biscuits', 'biscuits bakery cheese', 'biscuits gingerbread-man macarons crackers custard-cream bourbon jam-heart pink-wafer digestives shortbread biscuit-jar party-ring chocolate-fingers flapjack fortune-cookie fig-roll'),
  aisle('Sweets', 'sweets', 'chocolate-bar lollipop candy-cane wrapped-sweet gummy-bear gumball-machine candyfloss liquorice marshmallows toffee-apple sweet-jar chocolate-box sweet-bag jelly-worm sherbet chocolate-coins'),
  aisle('Fizzy Drinks', 'fizzy', 'cola-can water-bottle orange-juice cola-bottle lemonade orange-fizz energy-can ginger-beer ice-cream-float soda-cup soda-syphon bottle-crate bottle-cap bottle-opener ice-bucket lime-soda'),
  aisle('Crisps & Snacks', 'snacks bakery cheese', 'crisps pretzel crackers olives popcorn nachos crisp-tube peanuts cheese-puffs salsa breadsticks onion-rings pistachios rice-cakes snack-bar sausage-roll'),
  aisle('Pasta & Rice', 'pasta tins cheese', 'cheese grater passata spaghetti penne farfalle fusilli pasta-shell macaroni ravioli rice-sack rice-bowl noodle-box colander saucepan sushi'),
  aisle('Herbs & Spices', 'herbs fruit', 'plant-pot lemon chilli garlic ginger cinnamon star-anise pepper-mill salt-shaker mortar rosemary bay-leaves spice-jar spice-sack parsley red-onion'),
  aisle('Home Baking', 'baking cheese breakfast', 'cupcake butter egg-box milk-carton flour whisk rolling-pin mixing-bowl scales oven-glove piping-bag star-cutter wooden-spoon measuring-jug sprinkles cake-tin'),
  aisle('Deli', 'deli bakery cheese tins', 'cheese olives pickles mustard baguette ham salami sandwich sausages pork-pie quiche scotch-egg salad wrap pizza salmon'),
  aisle('Freezers', 'freezer breakfast fizzy', 'ice-cream waffle ice-bucket ice-lolly rocket-lolly peas fish-fingers frozen-pizza chips ice-cream-tub prawn choc-ice sundae ice-tray burger drumstick'),
  aisle('Flowers', 'flowers', 'plant-pot rose tulip sunflower daisy lavender cactus bouquet watering-can orchid daffodil poppy seed-packet trowel secateurs hanging-basket'),
  aisle('Bath & Soap', 'bath', 'rubber-duck soap-bottle candle soap-bar toothbrush toothpaste sponge bath-brush shampoo towels bath-bomb shower-head loo-roll hairbrush hand-mirror bathtub'),
  aisle('Cleaning', 'cleaning bath', 'sponge cleaning-spray bucket broom dustpan rubber-gloves washing-up-liquid washing-powder vacuum duster dustbin peg iron scrubbing-brush plunger washing-machine'),
  aisle('Stationery', 'stationery', 'pencil scissors set-square crayons notebook glue-stick tape stapler sharpener paint-palette envelope paper-clip calculator fountain-pen sticky-notes push-pin'),
  aisle('Toys', 'toys', 'teddy-bear rubber-duck toy-car gift-box robot train beach-ball kite blocks nesting-doll rocket dinosaur spinning-top yo-yo drum sailing-boat'),
];
export const themeOf = level => THEMES[Math.floor((level - 1) / PER_AISLE) % THEMES.length];
